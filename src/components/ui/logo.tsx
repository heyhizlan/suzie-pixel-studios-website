/** Replace the files in public/brand to change the logo everywhere. */
export function Logo({ className }: { className?: string }) {
  return <img src="/brand/logo.svg" alt="Suzie Pixel Studio" width={468} height={114} className={className} />;
}
