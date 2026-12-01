export type MediaType = 'movie' | 'anime' | 'web_series';
export type WatchStatus = 'plan_to_watch' | 'watching' | 'completed' | 'dropped';

export interface SourceLink {
  _id?: string;
  name: string;
  url: string;
}

export interface MediaReview {
  user: string;
  username: string;
  avatarUrl?: string;
  rating: number;
  review: string;
  categories: string[];
  tags: string[];
  updatedAt: string;
}

export interface MediaItem {
  _id: string;
  title: string;
  type: MediaType;
  languages: string[];
  releaseYear: number | null;
  countryOfOrigin: string;
  bannerUrl: string;
  bannerPublicId?: string;
  categories: string[];
  tags: string[];
  sources: SourceLink[];
  reviews: MediaReview[];
  averageRating: number;
  totalRatings: number;
  isAdminPick: boolean;
  tasteScore?: number;
  createdAt: string;
}

export interface WatchlistEntry {
  _id: string;
  media: MediaItem;
  watchStatus: WatchStatus;
  categories: string[];
  tags: string[];
  personalRating: number;
  personalReview: string;
  sources: SourceLink[];
  updatedAt: string;
}

export interface UserProfile {
  _id?: string;
  id?: string;
  username: string;
  email: string;
  role?: 'user' | 'admin';
  avatar?: {
    url: string;
    publicId: string;
  };
  preferences?: {
    languages: string[];
    categories: string[];
    tags: string[];
  };
  publicList?: WatchlistEntry[];
  privateList?: WatchlistEntry[];
}

export const LANGUAGE_PRESETS: string[] = [
  'English',
  'Hindi',
  'Telugu',
  'Tamil',
  'Malayalam',
  'Kannada',
  'Japanese',
  'Korean',
  'Spanish',
  'French',
  'German',
  'Mandarin',
  'Cantonese',
  'Italian',
  'Portuguese',
  'Russian',
  'Arabic',
  'Turkish',
  'Thai',
  'Indonesian',
  'Marathi',
  'Bengali',
  'Punjabi',
  'Gujarati',
  'Swedish',
  'Danish',
  'Norwegian',
  'Polish',
  'Persian',
  'Vietnamese',
];

export const CATEGORY_PRESETS: string[] = [
  'Action',
  'Adventure',
  'Animation',
  'Anime',
  'Biographical',
  'Comedy',
  'Coming of Age',
  'Crime',
  'Cyberpunk',
  'Dark Comedy',
  'Detective',
  'Disaster',
  'Documentary',
  'Drama',
  'Dystopian',
  'Espionage',
  'Family Drama',
  'Fantasy',
  'Feel-Good',
  'Gangster',
  'Heist',
  'Historical',
  'Horror',
  'Isekai',
  'Legal Drama',
  'Martial Arts',
  'Mecha',
  'Medical Drama',
  'Melodrama',
  'Military',
  'Musical',
  'Mystery',
  'Neo-Noir',
  'Paranormal',
  'Period Drama',
  'Political Thriller',
  'Post-Apocalyptic',
  'Psychological Thriller',
  'Revenge',
  'Rom-Com',
  'Romance',
  'Satire',
  'Sci-Fi',
  'Seinen',
  'Shojo',
  'Shonen',
  'Slasher',
  'Slice of Life',
  'Space Opera',
  'Sports',
  'Steampunk',
  'Superhero',
  'Supernatural',
  'Survival',
  'Suspense',
  'Tech Thriller',
  'Teen Drama',
  'Thriller',
  'Time Travel',
  'Tragedy',
  'True Crime',
  'War',
  'Western',
  'Zombies',
];

export const TAG_PRESETS: string[] = [
  'mind-bending',
  'plot-twist',
  'rewatch',
  'slow-burn',
  'binge-worthy',
  'underrated',
  'masterpiece',
  'tearjerker',
  'edge-of-your-seat',
  'cozy',
  'cult-classic',
  'visually-stunning',
  'great-soundtrack',
  'strong-female-lead',
  'anti-hero',
  'ensemble-cast',
  'based-on-true-story',
  'book-adaptation',
  'manga-adaptation',
  'webtoon-adaptation',
  'cliffhanger',
  'weekend-watch',
  'family-friendly',
  'dark-and-gritty',
  'philosophical',
  'nonlinear-timeline',
  'single-location',
  'whodunit',
  'buddy-cop',
  'found-family',
  'enemies-to-lovers',
  'slow-romance',
  'heartwarming',
  'nostalgic',
  'high-stakes',
  'mind-games',
  'overpowered-mc',
  'world-building',
  'mini-series',
  'one-season-wonder',
  'award-winner',
  'hidden-gem',
  'popcorn-flick',
  'late-night-watch',
  'thought-provoking',
];

export const COUNTRY_PRESETS: string[] = [
  'India',
  'United States',
  'Japan',
  'South Korea',
  'United Kingdom',
  'France',
  'Germany',
  'Spain',
  'Canada',
  'Australia',
  'China',
  'Taiwan',
  'Hong Kong',
  'Thailand',
  'Turkey',
  'Italy',
  'Brazil',
  'Mexico',
  'Argentina',
  'Sweden',
  'Denmark',
  'Norway',
  'Ireland',
  'New Zealand',
  'Russia',
  'Poland',
  'Iran',
  'Indonesia',
];

export const SOURCE_PRESETS: string[] = [
  'Netflix',
  'Amazon Prime Video',
  'Disney+ Hotstar',
  'JioCinema',
  'Crunchyroll',
  'YouTube',
  'Apple TV+',
  'Max (HBO)',
  'Hulu',
  'SonyLIV',
  'ZEE5',
  'Aha',
  'Sun NXT',
  'MUBI',
  'Lionsgate Play',
  'MX Player',
  'Bilibili',
  'Muse Asia',
  'Ani-One Asia',
  'Theater / Cinema',
];

export const STATUS_LABELS: Record<WatchStatus, string> = {
  plan_to_watch: 'Plan to Watch',
  watching: 'Watching',
  completed: 'Completed',
  dropped: 'Dropped',
};

export const TYPE_LABELS: Record<MediaType, string> = {
  movie: 'Movie',
  anime: 'Anime',
  web_series: 'Web Series',
};