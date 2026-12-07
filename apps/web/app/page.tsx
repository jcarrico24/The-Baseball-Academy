export default function LandingPage() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <div className="prototype-banner" role="note">
        Private MVP prototype. Not reviewed for public launch — see{" "}
        <code>README_START_HERE.md</code> for what is still required.
      </div>
      <main id="main" className="page">
        <section className="hero">
          <h1>Baseball Academy</h1>
          <p>
            A parent-directed way to practice baseball skills at home together. No public
            profiles, no child-directed tracking, and no account is required just to look
            around.
          </p>
          <div className="cta-row">
            <a href="/signup" className="button button-primary">
              Create a guardian account
            </a>
            <a href="/login" className="button button-secondary">
              Log in
            </a>
            <span className="button button-secondary" aria-disabled="true" title="Coming in a later milestone">
              See a sample skill
            </span>
          </div>
        </section>

        <section aria-labelledby="how-it-works-heading">
          <h2 id="how-it-works-heading">How it will work</h2>
          <ul className="card-list">
            <li className="card">
              <h3>Guardian sets things up</h3>
              <p>A parent or guardian creates the family account and gives consent before any player profile exists.</p>
            </li>
            <li className="card">
              <h3>Safety check first</h3>
              <p>Every session starts with a quick pain/fatigue check. Training is blocked, not pushed through, when something is flagged.</p>
            </li>
            <li className="card">
              <h3>Reviewed content only</h3>
              <p>Only lessons that have been through expert review are ever shown outside the admin preview.</p>
            </li>
          </ul>
        </section>

        <section aria-labelledby="status-heading">
          <h2 id="status-heading">Current status</h2>
          <p>
            Guardian signup, consent, and family/player management are now in place (M1). There is
            still no lesson content, safety engine, or training plan yet &mdash; those arrive in
            later milestones, each gated on its own review and tests.
          </p>
        </section>
      </main>
      <footer className="page">
        <p>Prototype software. Not medical, coaching, or safety advice. Adult supervision required.</p>
      </footer>
    </>
  );
}
