export interface PromptTemplate {
  emoji: string;
  label: string;
  prompt: string;
}

export const PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    emoji: "🎬",
    label: "Build a Netflix clone",
    prompt:
      "Build a Netflix-style streaming app with a featured hero banner, categorized horizontal movie/series rows, genre filter tabs, search bar, watchlist toggle, and a detail preview modal.",
  },
  {
    emoji: "📦",
    label: "Build an admin dashboard",
    prompt:
      "Build a clean SaaS admin dashboard with KPI metric cards, revenue/traffic charts, recent orders table with search and status filters, and a collapsible sidebar navigation.",
  },
  {
    emoji: "📋",
    label: "Build a kanban board",
    prompt:
      "Build a Kanban task board with To Do, In Progress, and Done columns, create/edit task modal, priority badges, column filtering, and moving cards between columns.",
  },
  {
    emoji: "🗂️",
    label: "Build a file manager",
    prompt:
      "Build a cloud file manager with folder tree navigation, grid and list view toggle, file search, upload/new-folder modal, file details inspector, and favorites.",
  },
  {
    emoji: "📺",
    label: "Build a YouTube clone",
    prompt:
      "Build a YouTube-style video platform with a responsive video grid, category pills, search filtering, interactive video player view with comments and up-next queue, and channel subscriptions.",
  },
  {
    emoji: "🛍️",
    label: "Build a store page",
    prompt:
      "Build a modern ecommerce storefront with hero banner, category tabs, product cards with quick-view modal, slide-out shopping cart drawer with quantity controls, and checkout confirmation.",
  },
  {
    emoji: "🏡",
    label: "Build an Airbnb clone",
    prompt:
      "Build a vacation rental booking app with category icon filters, location/guest search bar, property cards with wishlist hearts, image carousel, and a booking price calculator modal.",
  },
  {
    emoji: "🎵",
    label: "Build a Spotify clone",
    prompt:
      "Build a Spotify-style music player web app with sidebar playlists, featured albums grid, search tracks, liked songs toggle, and a persistent bottom playback bar with play/pause and progress.",
  },
];
