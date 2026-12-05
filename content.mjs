// Update the studio, product and media settings here, then run node build.mjs.
const studioName = 'Anomos Devs';

export const studio = {
  name: studioName,
  labsName: 'Anomos Labs',
  wordmark: ['ANOMOS', 'DEVS.'],
  origin: 'https://amonos-devs.steepseahorse32.chatgpt.site',
  motto: ['Build Different.', 'Make a Difference.'],
  hero: 'We build digital experiences that help people learn, grow and become more.',
  introduction: [
    'We believe technology should make life better. At ' + studioName + ', we bring together thoughtful design, engineering and creativity to build accessible applications that empower people to learn, improve and achieve more.',
    'We create products with purpose — not just to capture attention, but to make a lasting difference in everyday life.'
  ],
  projectsIntro: 'A collection of purposeful digital products designed to make learning, personal growth and productivity more accessible.',
  philosophyTitle: ['Technology With Purpose.', 'Progress Without Barriers.'],
  philosophy: [
    'We believe everyone deserves access to tools that help them become better.',
    'Our mission is to create applications that make learning easier, personal growth more achievable and productivity more meaningful.',
    'We build with curiosity, care and purpose — creating technology that serves people rather than simply demanding their attention.'
  ],
  progression: ['Learn.', 'Improve.', 'Become.'],
  aboutTitle: ['Different by Design.', 'Meaningful by Purpose.'],
  values: [
    ['Accessibility', 'Useful technology should be within everyone’s reach.'],
    ['Innovation', 'Challenge conventional ways of learning and working.'],
    ['Growth', 'Build products that help people become better every day.'],
    ['Purpose', 'Every feature should serve a meaningful need.'],
    ['Simplicity', 'Make complex ideas easier to understand.']
  ],
  contactTitle: ['Let’s Make', 'Something Meaningful.'],
  contactIntro: 'Have an idea, feedback or an opportunity to collaborate? We’d love to hear from you.',
  enquiries: {'General enquiries': null, 'Collaboration enquiries': null},
  social: {GitHub: null, LinkedIn: null, Instagram: null},
  newsletterEndpoint: null
};

// Image: { src: '/media/image.avif', alt: '...' }. Video: { src: '/media/clip.webm', poster: '/media/poster.webp' }.
// A scene adapter may export mount(element, { src, reducedMotion }) and return { progress(ratio), destroy() }.
export const media = {
  HERO_3D_PLACEHOLDER: { src: '/media/characters.glb', adapter: '/media/hero-scene.mjs' },
  PROJECT_01_PLACEHOLDER: null,
  PROJECT_02_PLACEHOLDER: null,
  STUDIO_REEL_PLACEHOLDER: null,
  PHILOSOPHY_VISUAL_PLACEHOLDER: null,
  STUDIO_LOGO_PLACEHOLDER: null
};

export const projects = [
  {
    slug: 'project-1', number: '01', name: 'Project 1',
    category: 'Education · Programming · Interactive Learning',
    status: 'In Development',
    description: 'A visual-first, gamified coding platform designed to help learners understand programming through interactive challenges, animated program execution and short daily learning sessions.',
    purpose: 'This project makes complex programming concepts easier to understand through visual experiences rather than passive memorization.',
    capabilities: ['Interactive programming lessons', 'Visual code execution', 'Gamified learning', 'Personalized learning paths', 'Daily streaks and challenges', 'AI-assisted learning'],
    media: 'PROJECT_01_PLACEHOLDER', launchUrl: null
  },
  {
    slug: 'project-2', number: '02', name: 'Project 2', category: 'Upcoming Product',
    status: 'Coming Soon', description: 'Our next idea is taking shape. More details will be revealed when the time is right.',
    media: 'PROJECT_02_PLACEHOLDER', launchUrl: null
  }
];
