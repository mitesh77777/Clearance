import { Icon } from "@/components/ui/icon";

export function DemoEntry({
  className = "landing-button",
  label = "Try Clearance",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <form className="demo-entry" action="/demo" method="post">
      <button className={className} type="submit">
        {label} <Icon name="arrow" />
      </button>
    </form>
  );
}
