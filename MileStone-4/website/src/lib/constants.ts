// Values shared by server and browser code.

/** YouTube's video categories that suit product videos (ids from videoCategories.list, region US). */
export const CATEGORIES: { id: string; label: string }[] = [
  { id: "22", label: "People & Blogs" },
  { id: "26", label: "Howto & Style" },
  { id: "28", label: "Science & Technology" },
  { id: "2", label: "Autos & Vehicles" },
  { id: "24", label: "Entertainment" },
  { id: "27", label: "Education" },
  { id: "17", label: "Sports" },
  { id: "19", label: "Travel & Events" },
  { id: "15", label: "Pets & Animals" },
  { id: "20", label: "Gaming" },
  { id: "10", label: "Music" },
];

export const PRIVACY = [
  { id: "public", label: "Public", note: "Anyone can find and watch it" },
  { id: "unlisted", label: "Unlisted", note: "Only people with the link" },
  { id: "private", label: "Private", note: "Only you" },
] as const;

export const ANGLES = ["Front", "Back", "Left side", "Right side", "Top", "Bottom", "Close-up", "In use", "Packaging"];

export const STATUS_LABEL = { scheduled: "Scheduled", pending: "Pending", published: "Published", failed: "Failed" } as const;

/** Sentify's comment analyser (Milestone 3), a separate website. */
export const ANALYSER_URL = (process.env.NEXT_PUBLIC_ANALYSER_URL || "https://sentify-analysis.vercel.app").replace(/\/$/, "");

/** The analyser with this YouTube video already filled in. */
export const analyseLink = (youtubeUrl: string) => `${ANALYSER_URL}/?url=${encodeURIComponent(youtubeUrl)}`;
