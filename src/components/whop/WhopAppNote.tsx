/* the two quiet notes of the Whop app: not open yet, or opened outside Whop */
export function WhopAppNote({ kind }: { kind: "closed" | "outside" }) {
  return (
    <main className="wa wa--note" data-testid={`whop-app-${kind}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="ReflectMe" width={44} height={44} />
      <h1 className="wa-title">ReflectMe</h1>
      <p className="wa-sub">The Mirror of Coherence Intelligence</p>
      <p className="wa-v">{kind === "closed" ? "The ReflectMe app opens here very soon." : "This page opens inside Whop. You can always enter the Mirror directly."}</p>
      <a className="wa-primary" href="https://www.reflectme.space" target="_top" rel="noopener">Open the Mirror</a>
    </main>
  );
}
