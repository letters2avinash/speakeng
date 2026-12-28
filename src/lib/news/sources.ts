/**
 * Public news feeds. Each story is rewritten in our own words and linked to its original.
 * Please confirm these feeds and their terms before we publish.
 */
export const NATIONAL_FEEDS = [
  { name: "The Hindu", url: "https://www.thehindu.com/news/national/feeder/default.rss" },
  { name: "BBC News India", url: "https://feeds.bbci.co.uk/news/world/asia/india/rss.xml" },
];

export const INTERNATIONAL_FEEDS = [
  { name: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { name: "The Hindu International", url: "https://www.thehindu.com/news/international/feeder/default.rss" },
];

/** Topics for the daily AI editorials. */
export const EDITORIAL_TOPICS = ["Education and exams in India", "Technology and jobs", "Cities and climate"];

/** Stories kept per scope each day. */
export const STORIES_PER_SCOPE = 5;
