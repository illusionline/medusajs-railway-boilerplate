const SkeletonProductPreview = () => {
  return (
    <div className="animate-pulse flex flex-col">
      <div className="aspect-[4/5] w-full bg-[#F5F5F5] rounded-none" />
      <div className="pt-3 flex flex-col gap-y-2">
        <div className="w-3/5 h-3.5 bg-[#F0F0F0] rounded-none" />
        <div className="w-1/4 h-3 bg-[#F0F0F0] rounded-none" />
      </div>
    </div>
  )
}

export default SkeletonProductPreview
