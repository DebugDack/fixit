import type { CarProfile, Diagnosis } from '../shared/prompt';

export const DEMO_CAR: CarProfile = { make: 'Volkswagen', model: 'Golf', year: '2014', engine: '1.6 TDI', fuel: 'Diesel', gearbox: 'Manual', mileage: '168 000 km' };

export const DEMO_PROBLEM = "When I turn the key it just clicks and the dashboard lights flicker. It was fine yesterday. It's been really cold.";

// Example content written for the demo, not a live AI answer.
export const DEMO_DIAGNOSIS: Diagnosis = {
  title: "Car clicks but won't start",
  summary: 'Your battery is almost certainly too weak to start the engine. Very common when it\'s cold.',
  urgency: 'drive_carefully',
  urgencyReason: 'Not dangerous, but it may not restart once you switch it off.',
  safetyWarnings: [
    'No smoking, flames or sparks near the battery: batteries can give off flammable gas.',
    'Always take the black (−) cable off first and put it back on last.',
  ],
  checks: [
    {
      title: 'Do the headlight test', location: 'headlights', videoSearch: 'clicking no start battery test',
      detail: 'Switch the headlights on, then turn the key to start. Watch the lights.',
      question: 'Did the lights go dim or go out?', yesCause: 0,
    },
    {
      title: 'Wiggle the battery clamps', location: 'battery', videoSearch: 'battery terminal location',
      detail: 'Engine off, key out. Open the bonnet, lift the battery cover and try to twist each clamp by hand.',
      question: 'Did a clamp move, or is there white or green crust?', yesCause: 1,
    },
    {
      title: 'Listen to the click', location: 'none', videoSearch: 'starter motor click no start',
      detail: 'Lights on, turn the key once and listen.',
      question: 'One single loud click, and the lights stay bright?', yesCause: 2,
    },
  ],
  causes: [
    {
      name: 'Weak battery', likelihood: 'high', percent: 75, difficulty: 'easy', time: '30–45 min', diyCost: '1 500–2 500 kr', garageCost: '2 500–4 000 kr',
      parts: [{
        name: '12 V AGM battery', icon: 'battery', location: 'battery', price: '1 500–2 500 kr',
        whatItLooksLike: 'A black box about the size of a shoebox, with a red cap on the + post.',
        whereToFind: 'Engine bay, left side as you face the car, under a clip-on plastic cover.',
        howToBuyRight: 'Give the shop your registration number. Start-stop Golfs need an AGM battery.',
      }],
      tools: [
        { name: '10 mm spanner', icon: 'spanner', why: 'Loosens the battery clamps.' },
        { name: '13 mm socket + extension', icon: 'socket_set', why: 'Undoes the hold-down bracket at the bottom.' },
        { name: 'Gloves', icon: 'gloves', why: 'Batteries can have acid on them.' },
      ],
      steps: [
        { title: 'Buy the right battery', detail: 'Take your registration number to a parts shop and ask for an AGM battery for this car. Many shops take the old one for recycling.', checkpoint: 'The new battery has the same size and + / − on the same sides as the old one.', location: 'battery', videoSearch: 'which battery' },
        { title: 'Take off the black cable', detail: 'Engine off, key out. Loosen the nut on the black (−) clamp with the 10 mm spanner, about 3 turns anticlockwise, and lift the clamp off. Tuck it to the side.', checkpoint: 'The black clamp can\'t touch the battery.', location: 'battery', videoSearch: 'disconnect battery' },
        { title: 'Take off the red cable', detail: 'Flip the red cap up, loosen the + clamp the same way and lift it off.', checkpoint: 'Both clamps are off and away from the battery.', location: 'battery', videoSearch: 'remove battery' },
        { title: 'Undo the hold-down', detail: 'At the bottom front of the battery is a small bracket. Undo its bolt with the 13 mm socket and extension, and lift the bracket out.', checkpoint: 'The battery can slide freely.', location: 'battery', videoSearch: 'battery hold down clamp' },
        { title: 'Lift the old battery out', detail: 'Use the handle if it has one. It weighs about 20 kg, so lift with your legs and keep it upright.', checkpoint: 'Old battery out, tray clean and dry.', location: 'battery', videoSearch: 'replace battery' },
        { title: 'Fit the new battery', detail: 'Lower it in the same way round, refit the hold-down and tighten it firmly so the battery can\'t move.', checkpoint: 'Push the battery: it doesn\'t move.', location: 'battery', videoSearch: 'install new battery' },
        { title: 'Red on first, black on last', detail: 'Put the red (+) clamp on and tighten until you can\'t twist it by hand. Then do the black (−) clamp the same way.', checkpoint: 'Neither clamp turns when you twist it.', location: 'battery', videoSearch: 'connect battery terminals' },
        { title: 'Start it and reset', detail: 'Start the engine. Set the clock, and run each electric window fully down and up to reset them.', checkpoint: 'Engine starts first time. If a warning light stays on, a garage can register the new battery (start-stop cars).', location: 'dashboard', videoSearch: 'reset windows after battery change' },
      ],
    },
    {
      name: 'Loose or dirty clamps', likelihood: 'medium', percent: 20, difficulty: 'easy', time: '15–20 min', diyCost: '0–100 kr', garageCost: '300–600 kr',
      parts: [],
      tools: [
        { name: '10 mm spanner', icon: 'spanner', why: 'Loosens and tightens the clamps.' },
        { name: 'Wire brush', icon: 'generic', why: 'Scrubs off the crust.' },
        { name: 'Gloves', icon: 'gloves', why: 'The crust is acid.' },
      ],
      steps: [
        { title: 'Black cable off first', detail: 'Engine off, key out. Loosen the black (−) clamp with the 10 mm spanner and lift it off. Then do the red (+) clamp.', checkpoint: 'Both clamps are off.', location: 'battery', videoSearch: 'disconnect battery' },
        { title: 'Scrub posts and clamps', detail: 'Brush the metal posts and the inside of each clamp until shiny. A spoon of baking soda in a cup of water fizzes the crust away.', checkpoint: 'Bare shiny metal, no white or green.', location: 'battery', videoSearch: 'clean battery terminals' },
        { title: 'Red on, then black on', detail: 'Push each clamp fully down on its post and tighten until you can\'t twist it by hand. Red first, black last.', checkpoint: 'The clamps don\'t move when you twist them.', location: 'battery', videoSearch: 'tighten battery terminals' },
        { title: 'Start it', detail: 'Turn the key.', checkpoint: 'Engine starts. If it still clicks, go back and do the battery fix.', location: 'dashboard', videoSearch: 'car won\'t start clicking' },
      ],
    },
    {
      name: 'Faulty starter motor', likelihood: 'low', percent: 5, difficulty: 'pro_only', time: '1–3 h', diyCost: '—', garageCost: '3 000–7 000 kr',
      parts: [],
      tools: [],
      steps: [
        { title: 'Stop trying to start it', detail: 'Repeated cranking can flatten the battery and overheat the starter.', checkpoint: 'Key out, car left as it is.', location: 'none', videoSearch: 'starter motor symptoms' },
        { title: 'Call a garage', detail: 'Say: "It gives one loud click and won\'t crank. Battery has been tested good." Ask for a quote before they start.', checkpoint: 'You have a price and a time.', location: 'none', videoSearch: 'starter motor replacement cost' },
        { title: 'Get it there safely', detail: 'If it won\'t start at all, use roadside assistance or a tow; your insurance may include it.', checkpoint: 'Car booked in.', location: 'none', videoSearch: 'tow car to garage' },
      ],
    },
  ],
  glossary: [
    { term: 'Clamp / terminal', meaning: 'The metal post on the battery and the cable clip that grabs it. + is red, − is black.' },
    { term: 'AGM battery', meaning: 'A sealed battery type that start-stop cars need.' },
    { term: 'Starter motor', meaning: 'A small electric motor that spins the engine to start it.' },
  ],
  callAPro: "Get a garage if it still won't start after a new battery, if you smell burning, or if a warning light stays on after the battery change.",
  questions: [],
  sources: [],
};
