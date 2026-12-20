// every word, link and photo on the site. to change what the site says, edit this file only.

export const site = {
  name: 'Paul Yoon',
  role: 'Software Engineer & Researcher',
  place: 'Menlo Park, CA',
  description:
    'Fourth year at Stanford studying Computer Science, Mathematics, and Music. Engineer at Numenor AI.',
}

export type Org = {
  name: string
  url: string
  icon: string
  /** draw a hairline round the icon: for icons on a white square, and dark ones that would vanish into the page */
  edge?: boolean
}

export const orgs = {
  numenor: { name: 'Numenor AI', url: 'https://numenor.ai/', icon: '' },
  sso: { name: 'Stanford Symphony Orchestra', url: 'https://orchestras.stanford.edu/ensembles/sso', icon: '/icons/sso.png' },
  aws: { name: 'Amazon Web Services', url: 'https://aws.amazon.com/sagemaker/hyperpod/', icon: '/icons/aws.png', edge: true },
  ashley: { name: 'Stanford Ashley Lab', url: 'https://ashleylab.stanford.edu', icon: '/icons/math.png', edge: true },
  aimi: { name: 'Stanford AIMI', url: 'https://aimi.stanford.edu', icon: '/icons/aimi.png', edge: true },
  math: { name: 'Stanford Mathematics', url: 'https://fredraj3.github.io/SemicircleLaw/', icon: '/icons/math.png', edge: true },
  sundial: { name: 'Sundial', url: 'https://www.axios.com/2026/10/23/meta-ai-data-platform-sundial', icon: '/icons/sundial.png' },
  med: { name: 'Stanford School of Medicine', url: 'https://jnm.snmjournals.org/content/62/supplement_1/143', icon: '/icons/med.png', edge: true },
} satisfies Record<string, Org>

export const previously: { org: Org; start: string; end: string }[] = [
  { org: orgs.aws, start: 'Jun 2026', end: 'Aug 2026' },
  { org: orgs.ashley, start: 'Jan 2026', end: 'Jun 2026' },
  { org: orgs.aimi, start: 'Sep 2025', end: 'Mar 2026' },
  { org: orgs.math, start: 'Jun 2025', end: 'Aug 2025' },
  { org: orgs.sundial, start: 'Jul 2024', end: 'Sep 2024' },
  { org: orgs.med, start: 'May 2020', end: 'Jun 2023' },
]

export const contact: { label: string; handle: string; href: string }[] = [
  { label: 'github', handle: 'pauly00n', href: 'https://github.com/pauly00n' },
  { label: 'email', handle: 'pauljy@stanford.edu', href: 'mailto:pauljy@stanford.edu' },
  { label: 'linkedin', handle: 'pauljinyoon', href: 'https://linkedin.com/in/pauljinyoon' },
  { label: 'twitter', handle: '@asian1x', href: 'https://x.com/asian1x' },
  { label: 'resume', handle: 'pdf', href: '/resume.pdf' },
]

export const people = {
  clevenger: { name: 'Jesse Clevenger', url: 'https://jesseclevenger.com' },
  beli: { name: '@asians on Beli', url: 'https://beliapp.co/app/asians' },
}

// the memories page. order matters: it fills the board in app/memories/page.tsx as
// hero, then lane a (three), lane b (two tall), lane c (three).
// caption: leave '' for none; any text shows as a quiet line on hover.
// focus: which part of the photo to keep when the tile crops it (css object-position).
export type Memory = { src: string; alt: string; w: number; h: number; caption: string; focus: string }

export const memories: Memory[] = [
  { src: '/memories/sparklers.jpg', alt: 'Friends gathered around sparklers at night', w: 1024, h: 768, caption: 'goofs', focus: '50% 55%' },
  { src: '/memories/patio.jpg', alt: 'Two friends holding drinks on a patio lit green and purple', w: 768, h: 1024, caption: 'me and the goat', focus: '50% 40%' },
  { src: '/memories/sea-lion.jpg', alt: 'Hugging a painted sea lion statue on a pier', w: 768, h: 1024, caption: 'lil bro', focus: '45% 45%' },
  { src: '/memories/mirror.jpg', alt: 'Mirror photo of two friends in matching striped pajamas', w: 768, h: 1024, caption: 'post massage', focus: '40% 45%' },
  { src: '/memories/cove.jpg', alt: 'Sitting on rocks above the ocean, looking out at the horizon', w: 666, h: 1182, caption: 'sunset', focus: '60% 60%' },
  { src: '/memories/shibuya.jpg', alt: 'Shibuya crossing under a clear sky', w: 768, h: 1024, caption: 'JAPAN!!', focus: '18% 60%' },
  { src: '/memories/tide-rocks.jpg', alt: 'Standing on coastal rocks in front of a wide blue sea', w: 768, h: 1024, caption: 'monterey!!', focus: '50% 70%' },
  { src: '/memories/sunset.jpg', alt: 'Orange and violet sunset over a backyard', w: 768, h: 1024, caption: 'home sweet home', focus: '50% 40%' },
  { src: '/memories/villa.jpg', alt: 'Friends by a pool under woven lanterns at night', w: 768, h: 1024, caption: 'bali', focus: '50% 60%' },
]
