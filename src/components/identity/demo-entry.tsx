import { Icon } from "@/components/ui/icon";

export function DemoEntry({
  className = "landing-button",
}: {
  className?: string;
}) {
  return (
    <form className="demo-entry" action="/demo" method="post">
      <button className={className} type="submit">
        Try Clearance <Icon name="arrow" />
      </button>
    </form>
  );
}
