"use client";

// Demo-only persona switching. The form posts to the isolated demo route,
// which replaces the session and clears the previous answer.
export function DemoPersona({
  persona,
  personas,
  scope,
}: {
  persona: string;
  personas: { id: string; name: string }[];
  scope: string;
}) {
  const id = "demo-persona-" + scope;
  return (
    <form className="demo-persona" action="/demo/persona" method="post">
      <label htmlFor={id}>Demo persona</label>
      <select id={id} name="persona" defaultValue={persona}>
        {personas.map(({ id: value, name }) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
      <button type="submit">Switch persona</button>
    </form>
  );
}
