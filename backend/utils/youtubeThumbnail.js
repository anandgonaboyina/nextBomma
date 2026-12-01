const extractYouTubeId = (url) => {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();

  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtube\.com\/watch\?.+&v=)([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
  ];

  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match && match[1]) return match[1];
  }
  return null;
};

const resolveMediaBanner = (bannerInput, sources = []) => {
  const ytFromBanner = extractYouTubeId(bannerInput);
  if (ytFromBanner) {
    return `https://img.youtube.com/vi/${ytFromBanner}/hqdefault.jpg`;
  }

  if (bannerInput && bannerInput.trim()) {
    return bannerInput.trim();
  }

  for (const src of sources) {
    const ytFromSource = extractYouTubeId(src?.url);
    if (ytFromSource) {
      return `https://img.youtube.com/vi/${ytFromSource}/hqdefault.jpg`;
    }
  }

  return '';
};

module.exports = {
  extractYouTubeId,
  resolveMediaBanner,
};