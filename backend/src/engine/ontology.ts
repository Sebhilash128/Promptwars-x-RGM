import { RecommendationCategory } from '@tech-recommender/shared';

/**
 * Transparent, lightweight semantic relationship map.
 * Connects specific topics, subtopics, and domains to broader technology interest categories.
 */

export interface SemanticCluster {
  interestName: string;
  category: RecommendationCategory;
  relatedTopics: string[];
  relatedSubtopics: string[];
  relatedDomains: string[];
  isTechnology: boolean;
}

export const SEMANTIC_CLUSTERS: Record<string, SemanticCluster> = {
  softwareEngineering: {
    interestName: 'Software Engineering & System Architecture',
    category: 'HLD',
    relatedTopics: [
      'Java',
      'Technical Interviews',
      'Software Engineer Lifestyle',
      'Developer Hardware',
      'Distributed Caching',
      'Programming',
      'API Security',
    ],
    relatedSubtopics: [
      'syntax',
      'compiler errors',
      'programming humor',
      'data structures',
      'algorithms',
      'whiteboard interview',
      'interview prep',
      'work from home',
      'code review',
      'developer productivity',
      'remote work',
      'workstations',
      'compilation benchmarks',
      'Docker performance',
      'Apple Silicon',
      'Redis',
      'cache-aside',
      'consistent hashing',
      'high availability',
      'system design',
    ],
    relatedDomains: ['Software Engineering', 'Hardware'],
    isTechnology: true,
  },
  artificialIntelligence: {
    interestName: 'Artificial Intelligence & Deep Learning',
    category: 'AI',
    relatedTopics: ['Transformers Architecture', 'AI Tools Hype', 'Machine Learning', 'Deep Learning'],
    relatedSubtopics: [
      'multi-head attention',
      'self-attention',
      'linear algebra',
      'deep learning',
      'neural networks',
      'prompt engineering',
      'no-code shortcuts',
      'get rich quick',
    ],
    relatedDomains: ['Artificial Intelligence'],
    isTechnology: true,
  },
  cybersecurity: {
    interestName: 'Cybersecurity & Application Defense',
    category: 'Cybersecurity',
    relatedTopics: ['API Security', 'Vulnerability Assessment', 'Network Security'],
    relatedSubtopics: ['JWT', 'authentication bypass', 'cryptographic flaws', 'secure coding', 'exploits'],
    relatedDomains: ['Cybersecurity'],
    isTechnology: true,
  },
  hardware: {
    interestName: 'Developer Hardware & Workstations',
    category: 'Hardware',
    relatedTopics: ['Developer Hardware', 'Computer Architecture', 'Workstations'],
    relatedSubtopics: ['workstations', 'compilation benchmarks', 'Docker performance', 'Apple Silicon', 'benchmarks'],
    relatedDomains: ['Hardware'],
    isTechnology: true,
  },
  gaming: {
    interestName: 'Gaming & Interactive Entertainment',
    category: 'Other',
    relatedTopics: ['Open World RPGs', 'Action RPGs', 'Game Reviews'],
    relatedSubtopics: ['boss battles', 'secrets', 'gameplay walkthrough', 'fantasy'],
    relatedDomains: ['Gaming'],
    isTechnology: false,
  },
  entertainment: {
    interestName: 'Film Production & Visual Effects',
    category: 'Other',
    relatedTopics: ['Cinematography & VFX', 'Film Production'],
    relatedSubtopics: ['practical effects', 'CGI', 'compositing', 'film analysis'],
    relatedDomains: ['Entertainment'],
    isTechnology: false,
  },
};

/**
 * Returns relevance score [0, 1] of a Reel to a given Semantic Cluster.
 */
export function getClusterRelevance(
  cluster: SemanticCluster,
  topic: string,
  subtopics: string[],
  domain: string
): number {
  let score = 0;
  const topicLower = topic.toLowerCase();
  const domainLower = domain.toLowerCase();

  if (cluster.relatedDomains.some((d) => d.toLowerCase() === domainLower)) {
    score += 0.4;
  }

  if (cluster.relatedTopics.some((t) => t.toLowerCase() === topicLower)) {
    score += 0.4;
  }

  const subtopicOverlap = subtopics.filter((st) =>
    cluster.relatedSubtopics.some((rst) => rst.toLowerCase() === st.toLowerCase())
  ).length;

  if (subtopicOverlap > 0) {
    score += Math.min(0.2, subtopicOverlap * 0.1);
  }

  return Math.min(1, score);
}
