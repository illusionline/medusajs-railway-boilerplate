const { execSync } = require("child_process");
const { Client } = require("pg");
const path = require("path");
const fs = require("fs");

const MEDUSA_SERVER_PATH = path.join(process.cwd(), ".medusa/server");

const client = new Client({
  connectionString: process.env.DATABASE_URL,
});

const checkIfSeeded = async () => {
  try {
    await client.connect();
    const res = await client.query('SELECT 1 FROM "user" LIMIT 1;');
    return res.rowCount && res.rowCount > 0;
  } catch (error) {
    if (error.message.includes('relation "user" does not exist')) {
      return false;
    }
    console.error("Unexpected error checking if database is seeded:", error);
    process.exit(1);
  } finally {
    await client.end();
  }
};

const ensurePublishableKey = async () => {
  const publishableKey = process.env.MEDUSA_PUBLISHABLE_KEY;
  if (!publishableKey) {
    console.log(
      "MEDUSA_PUBLISHABLE_KEY not set, skipping publishable key sync.",
    );
    return;
  }

  const updateClient = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await updateClient.connect();
    console.log("Ensuring publishable key matches MEDUSA_PUBLISHABLE_KEY...");

    // Fetch all publishable keys
    const { rows } = await updateClient.query(
      "SELECT id, token FROM api_key WHERE type = 'publishable' ORDER BY created_at ASC",
    );

    if (rows.length === 0) {
      throw new Error(
        "No publishable key found in the database. Ensure the seed script has run.",
      );
    }

    const [firstKey, ...extraKeys] = rows;
    if (firstKey.token !== publishableKey) {
      await updateClient.query("UPDATE api_key SET token = $1 WHERE id = $2", [
        publishableKey,
        firstKey.id,
      ]);
      console.log(
        `Updated publishable key (ID: ${firstKey.id}) to match environment variable.`,
      );
    } else {
      console.log(
        `Publishable key (ID: ${firstKey.id}) already matches environment variable.`,
      );
    }
  } catch (error) {
    console.error("Failed to update publishable key:", error);
  } finally {
    await updateClient.end();
  }
};

const ensureIllusionOrderNumberTrigger = async () => {
  if (!process.env.DATABASE_URL) {
    console.log(
      "DATABASE_URL not set, skipping ILLUSION 8-digit order number trigger setup.",
    );
    return;
  }

  const seqClient = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  const triggerSql = `
    CREATE TABLE IF NOT EXISTS illusion_system_migrations (
      key TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE SEQUENCE IF NOT EXISTS illusion_order_number_seq
      START WITH 1237
      INCREMENT BY 1
      MINVALUE 1
      NO MAXVALUE
      CACHE 1;

    CREATE OR REPLACE FUNCTION assign_illusion_order_number()
    RETURNS TRIGGER
    LANGUAGE plpgsql
    AS $$
    DECLARE
      base_meta jsonb;
      existing_num text;
      old_num text;
      seq_val bigint;
      seq_middle text;
    BEGIN
      IF NEW.metadata IS NULL OR jsonb_typeof(NEW.metadata) <> 'object' THEN
        base_meta := '{}'::jsonb;
      ELSE
        base_meta := NEW.metadata;
      END IF;

      existing_num := NULLIF(BTRIM(COALESCE(base_meta->>'illusion_order_number', '')), '');

      IF TG_OP = 'INSERT' THEN
        IF existing_num IS NULL THEN
          seq_val := nextval('illusion_order_number_seq');
          seq_middle := CASE
            WHEN seq_val < 10000 THEN LPAD(seq_val::text, 4, '0')
            ELSE seq_val::text
          END;
          NEW.metadata := base_meta || jsonb_build_object(
            'illusion_order_number',
            '29' || seq_middle || '21'
          );
        END IF;
        RETURN NEW;
      END IF;

      IF TG_OP = 'UPDATE' THEN
        IF existing_num IS NULL
           AND OLD.metadata IS NOT NULL
           AND jsonb_typeof(OLD.metadata) = 'object' THEN
          old_num := NULLIF(BTRIM(COALESCE(OLD.metadata->>'illusion_order_number', '')), '');
          IF old_num IS NOT NULL THEN
            NEW.metadata := base_meta || jsonb_build_object(
              'illusion_order_number',
              old_num
            );
          END IF;
        END IF;
        RETURN NEW;
      END IF;

      RETURN NEW;
    END;
    $$;

    DO $$
    DECLARE
      tbl_rec RECORD;
      already_calibrated boolean;
      effective_val bigint;
    BEGIN
      FOR tbl_rec IN
        SELECT c.table_name
        FROM information_schema.columns c
        JOIN information_schema.tables t
          ON t.table_schema = c.table_schema
         AND t.table_name = c.table_name
        WHERE c.table_schema = current_schema()
          AND c.table_name IN ('order', 'orders')
          AND c.column_name = 'metadata'
          AND t.table_type = 'BASE TABLE'
      LOOP
        IF NOT EXISTS (
          SELECT 1
          FROM pg_trigger trg
          JOIN pg_class cls ON cls.oid = trg.tgrelid
          JOIN pg_namespace nsp ON nsp.oid = cls.relnamespace
          WHERE trg.tgname = 'trg_assign_illusion_order_number'
            AND cls.relname = tbl_rec.table_name
            AND nsp.nspname = current_schema()
        ) THEN
          EXECUTE format(
            'CREATE TRIGGER trg_assign_illusion_order_number BEFORE INSERT OR UPDATE OF metadata ON %I FOR EACH ROW EXECUTE FUNCTION assign_illusion_order_number()',
            tbl_rec.table_name
          );
        END IF;
      END LOOP;

      SELECT EXISTS (
        SELECT 1
        FROM illusion_system_migrations
        WHERE key = 'illusion_seq_calibrated_1236'
      ) INTO already_calibrated;

      IF NOT already_calibrated THEN
        FOR tbl_rec IN
          SELECT c.table_name
          FROM information_schema.columns c
          JOIN information_schema.tables t
            ON t.table_schema = c.table_schema
           AND t.table_name = c.table_name
          WHERE c.table_schema = current_schema()
            AND c.table_name IN ('order', 'orders')
            AND c.column_name = 'metadata'
            AND t.table_type = 'BASE TABLE'
        LOOP
          EXECUTE format($bf$
            WITH numbered AS (
              SELECT
                id,
                (1236 - ROW_NUMBER() OVER (ORDER BY created_at DESC, id DESC) + 1) AS assigned_counter
              FROM %I
              WHERE metadata IS NULL
                 OR jsonb_typeof(metadata) <> 'object'
                 OR NULLIF(BTRIM(COALESCE(metadata->>'illusion_order_number', '')), '') IS NULL
            )
            UPDATE %I AS o
            SET metadata = (
              CASE
                WHEN o.metadata IS NULL OR jsonb_typeof(o.metadata) <> 'object' THEN '{}'::jsonb
                ELSE o.metadata
              END
            ) || jsonb_build_object(
              'illusion_order_number',
              '29' || LPAD(GREATEST(numbered.assigned_counter, 1)::text, 4, '0') || '21'
            )
            FROM numbered
            WHERE o.id = numbered.id
              AND numbered.assigned_counter >= 1
          $bf$, tbl_rec.table_name, tbl_rec.table_name);
        END LOOP;

        PERFORM setval('illusion_order_number_seq', 1236, true);

        INSERT INTO illusion_system_migrations (key)
        VALUES ('illusion_seq_calibrated_1236')
        ON CONFLICT (key) DO NOTHING;
      ELSE
        SELECT CASE WHEN is_called THEN last_value ELSE last_value - 1 END
        INTO effective_val
        FROM illusion_order_number_seq;

        IF effective_val < 1236 THEN
          PERFORM setval('illusion_order_number_seq', 1236, true);
        END IF;
      END IF;
    END
    $$;
  `;

  try {
    await seqClient.connect();
    await seqClient.query(triggerSql);
    const { rows } = await seqClient.query(
      "SELECT last_value, is_called FROM illusion_order_number_seq;",
    );
    const row = rows[0] || {};
    const lastVal = Number(row.last_value || 1236);
    const isCalled = Boolean(row.is_called);
    const nextCounter = isCalled ? lastVal + 1 : lastVal;
    const padded =
      nextCounter < 10000
        ? String(nextCounter).padStart(4, "0")
        : String(nextCounter);
    console.log(
      `[illusion-order-seq] Global sequence & BEFORE INSERT trigger active on "order" (is_called=${isCalled}, last_value=${lastVal} -> next global order will receive 29${padded}21).`,
    );
  } catch (error) {
    console.error(
      "Failed to ensure ILLUSION 8-digit order number trigger:",
      error,
    );
    process.exit(1);
  } finally {
    await seqClient.end();
  }
};

const start = async () => {
  console.log("Starting Railway initialization...");

  if (!fs.existsSync(MEDUSA_SERVER_PATH)) {
    console.error(
      `Error: ${MEDUSA_SERVER_PATH} does not exist. Please run 'pnpm run build' first.`,
    );
    process.exit(1);
  }

  if (process.env.MEDUSA_WORKER_MODE === "worker") {
    console.log("Running in worker mode, skipping database seeding.");
    return;
  }

  try {
    console.log("Running migrations...");
    execSync("medusa db:migrate", {
      cwd: MEDUSA_SERVER_PATH,
      stdio: "inherit",
    });
  } catch (error) {
    console.error("Failed to run migrations:", error);
    process.exit(1);
  }

  await ensureIllusionOrderNumberTrigger();

  const isSeeded = await checkIfSeeded();
  if (!isSeeded) {
    console.log("Database is not seeded. Seeding now...");
    try {
      console.log("Running seed script...");
      execSync("medusa exec ./src/scripts/seed.js", {
        cwd: MEDUSA_SERVER_PATH,
        stdio: "inherit",
      });

      const adminEmail = process.env.MEDUSA_ADMIN_EMAIL;
      const adminPassword = process.env.MEDUSA_ADMIN_PASSWORD;
      if (adminEmail && adminPassword) {
        console.log("Creating admin user...");
        execSync(`medusa user -e "${adminEmail}" -p "${adminPassword}"`, {
          cwd: MEDUSA_SERVER_PATH,
          stdio: "inherit",
        });
      }

      console.log("Database seeded and admin user created successfully.");
    } catch (error) {
      console.error("Failed to seed database or create admin user:", error);
      process.exit(1);
    }
  } else {
    console.log("Database is already seeded. Skipping seeding.");
  }

  await ensurePublishableKey();

  try {
    console.log(
      "Ensuring Worldwide AED Region & 3-Tier Shipping configuration...",
    );
    execSync("medusa exec ./src/scripts/setup-worldwide-shipping.js", {
      cwd: MEDUSA_SERVER_PATH,
      stdio: "inherit",
    });
  } catch (error) {
    console.error(
      "Non-fatal warning during Worldwide AED shipping setup (continuing server startup):",
      error.message || error,
    );
  }
};

start();
