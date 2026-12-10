import { useState } from "react";

interface Props {
  domain: string;
}

export default function Favicon({ domain }: Props) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span className="flex h-4 w-4 shrink-0 items-center justify-center bg-muted text-[9px] font-semibold text-muted-foreground">
        {domain.replace(/^www\./, "").charAt(0).toUpperCase()}
      </span>
    );
  }

  return (
    <img
      src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`}
      alt=""
      width={16}
      height={16}
      loading="lazy"
      className="h-4 w-4 shrink-0"
      onError={() => setFailed(true)}
    />
  );
}
