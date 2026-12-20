export default function Home({ onNavigate }) {
  const steps = [
    {
      num: '01',
      title: 'Assess winter conditions',
      desc: 'Check live temperature, visibility, and winter caution scores before heading out.',
    },
    {
      num: '02',
      title: 'Plan and share your journey',
      desc: 'Set your route, expected arrival time, and choose a trusted contact to watch over you.',
    },
    {
      num: '03',
      title: 'Check in while travelling',
      desc: 'Tap "I\'m OK" at scheduled intervals—or trigger immediate escalation if you need help.',
    },
    {
      num: '04',
      title: 'Confirm safe arrival',
      desc: 'Close out your trip once you arrive safely so your contact knows you made it.',
    },
  ];

  return (
    <div>
      <section className="hero">
        <span className="hero-badge">Winter Journey Safety & Check-Ins</span>
        <h1>Get home through the fog. Someone is looking out for you.</h1>
        <p>
          DuskGuard pairs real-time winter weather caution assessments with timed safety
          check-ins so a trusted contact is alerted if you miss a check-in.
        </p>
        <div className="hero-actions">
          <button
            className="btn btn-primary"
            onClick={() => onNavigate('create')}
          >
            Plan My Journey
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => onNavigate('contact')}
          >
            Trusted Contact View
          </button>
        </div>
      </section>

      <section className="steps-grid">
        {steps.map((step) => (
          <div key={step.num} className="step-card">
            <div className="step-number">STEP {step.num}</div>
            <h3>{step.title}</h3>
            <p>{step.desc}</p>
          </div>
        ))}
      </section>
    </div>
  );
}