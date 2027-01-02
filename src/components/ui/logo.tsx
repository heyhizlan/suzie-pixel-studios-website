/** Replace the files in public/brand to change the logo everywhere. */
export function Logo({ className }: { className?: string }) {
  return <img src="/brand/logo.svg" alt="Suzie Pixel Studio" width={1080} height={282} className={className} />;
}
