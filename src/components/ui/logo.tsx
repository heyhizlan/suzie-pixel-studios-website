/** Replace the files in public/brand to change the logo everywhere. */
export function Logo({ white, className }: { white?: boolean; className?: string }) {
  return <img src={white ? "/brand/logo-white.svg" : "/brand/logo.svg"} alt="Suzie Pixel Studio" width={455} height={111} className={className} />;
}
