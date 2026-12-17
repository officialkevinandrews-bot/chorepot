export function ChorepotBrandMark({
  size = "md",
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const px = size === "sm" ? 26 : size === "lg" ? 48 : 40;
  return (
    <span
      className={`brand-mark ${size === "sm" ? "brand-mark-sm" : size === "lg" ? "brand-mark-lg" : ""} ${className}`.trim()}
      aria-hidden="true"
    >
      <img
        src="/brand-mark.webp"
        alt=""
        width={px}
        height={px}
        className="brand-mark-img"
      />
    </span>
  );
}
