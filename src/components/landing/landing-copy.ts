export const LANDING_PAGE_TITLE = "Practice — Learn, track, and solve";

/** Document head + structured data for guest `/` (see {@link LandingSeo}). */
export const LANDING_SEO = {
  title: LANDING_PAGE_TITLE,
  description:
    "Study guides you can keep private or publish, with steps and assessments, plus a coding problem library across LeetCode, Codeforces, and more. Organize topics, mark solves yourself, and track guide progress separately from solve streaks.",
  siteName: "Practice",
  /** Public asset for Open Graph / Twitter (see `public/og-image.jpg`). */
  ogImagePath: "/og-image.jpg",
  ogImageWidth: 1280,
  ogImageHeight: 720,
  ogImageAlt:
    "Practice — study guides and coding problem tracking across competitive programming platforms",
  jsonLd: {
    name: "Practice",
    applicationCategory: "EducationalApplication",
  },
} as const;

export const LANDING_HERO = {
  title: "Learn deeply. Practice deliberately. Track your progress.",
  subtitle:
    "Build study guides with linked problems and assessments, and publish the ones worth sharing. Save problems from any judge into your own topic library. You mark them solved — no automatic judging.",
} as const;

export const LANDING_HOW_IT_WORKS = {
  title: "How it works",
  subtitle: "From a new learning path or saved problem to your next practice session.",
  steps: [
    {
      title: "Save",
      body: "Add problem URLs from any HTTPS judge, or create a guide and break it into study steps.",
    },
    {
      title: "Organize",
      body: "Tag problems with your topics, or structure a guide tree with required and optional steps.",
    },
    {
      title: "Practice",
      body: "Study content in-app and open linked problems on the platform where they live.",
    },
    {
      title: "Track",
      body: "Guide completion counts required steps; your library tracks solves and streaks separately.",
    },
  ],
} as const;

export const LANDING_FEATURES = {
  title: "Built for daily learning and practice",
  items: [
    {
      title: "Guides",
      description:
        "Create or import study paths, resume where you left off, and publish a guide when it’s ready for readers.",
    },
    {
      title: "Library",
      description:
        "Filter by status, platform, and topic. Search titles and notes in a dense list built for repeated use.",
    },
    {
      title: "Topics",
      description:
        "Create, rename, and remove topic labels. See solved counts and what is left under each topic.",
    },
    {
      title: "Overview",
      description:
        "Continue learning and your practice queue on one dashboard, with separate coding activity charts.",
    },
  ],
} as const;

export const LANDING_PLATFORMS = {
  gridLoadError: "We couldn't refresh the full platform list. Showing common supported judges.",
} as const;

export const LANDING_PRIVACY = {
  title: "Your learning, your choice",
  subtitle: "Keep your learning personal and share practice details when you want to.",
  bullets: [
    "Study guides are private until you publish them, and draft steps stay hidden after.",
    "Choose whether to share your practice summary and individual topics.",
    "Study-guide progress and coding-problem solves are tracked separately.",
  ],
} as const;

export const LANDING_CTA = {
  title: "Start your workspace",
  description:
    "Create a free account to start a study guide or save your first coding problem.",
  registerLabel: "Create account",
  signInLabel: "Sign in",
} as const;

export const LANDING_PREVIEW_ARIA = "Example learning guide and coding problem library";