import { useState } from "react";

interface Props {
  domain: string;
}

export default function Favicon({ domain }: Props) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#F4F4F5] text-[11px] font-semibold text-[#52525B]">
        {domain.replace(/^www\./, "").charAt(0).toUpperCase()}
      </span>
    );
  }

  return (
    <img
      src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`}
      alt=""
      width={20}
      height={20}
      loading="lazy"
      className="h-5 w-5 shrink-0 rounded"
      onError={() => setFailed(true)}
    />
  );
}
