import { Link } from "react-router-dom";

// default height: a tall logo needs more room
export function LogoBadge({ className = "h-16" }: { className?: string }) {
  return (
    <Link to="/" className="inline-flex rounded-md bg-white p-1.5">
      <span className={`flex items-center px-3 font-display font-semibold text-espresso ${className}`}>
        VSS Hair
      </span>
    </Link>
  );
}