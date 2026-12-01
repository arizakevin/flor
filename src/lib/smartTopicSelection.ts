/**
 * Smart topic selection utility for frontend
 * Provides creative topic selection while preserving core topic
 */

export interface TopicSelectionResult {
  selectedTopics: string[];
  strategy: 'favorites' | 'ai_creative' | 'ai_exploration';
  guidance: string;
}

/**
 * Get random topics from a list
 */
function getRandomTopics(topics: string[], min: number = 1, max: number = 2): string[] {
  if (!topics || topics.length === 0) return [];
  const count = Math.min(
    Math.floor(Math.random() * (max - min + 1)) + min,
    topics.length
  );
  return topics.sort(() => Math.random() - 0.5).slice(0, count);
}

/**
 * Smart topic selection for topic buttons
 * Preserves the core topic while giving AI maximum creativity
 */
export function getSmartTopicsForButton(
  coreTopic: string,
  favoriteTopics: string[],
  childAge?: number
): TopicSelectionResult {
  // Give AI maximum creative freedom with minimal constraints
  const random = Math.random();
  
  if (random < 0.3) {
    // 30% - Include 1-2 favorite topics when naturally relevant
    const selected = getRandomTopics(favoriteTopics, 1, 2);
    return {
      selectedTopics: [coreTopic, ...selected],
      strategy: 'favorites',
      guidance: `Focus on ${coreTopic} and naturally weave in these interests when they enhance the learning experience`
    };
  } else {
    // 70% - Give AI complete creative freedom
    return {
      selectedTopics: [coreTopic],
      strategy: 'ai_creative',
      guidance: `Focus on ${coreTopic} but use your full creativity and knowledge to make this educational experience unique, engaging, and surprising. Don't limit yourself to predefined topics - explore any educational connections that will spark curiosity and learning. Be innovative in how you present information and make unexpected but educational connections.`
    };
  }
}

/**
 * Generate contextual guidance for topic selection
 */
export function getContextualGuidance(
  childAge?: number,
  currentTime?: Date
): string {
  let guidance = '';
  
  // Age-appropriate guidance
  if (childAge) {
    if (childAge <= 5) {
      guidance += 'Focus on concrete, visual topics that young children can understand and relate to. ';
    } else if (childAge <= 8) {
      guidance += 'Mix concrete and abstract concepts, encouraging curiosity and questions. ';
    } else {
      guidance += 'Explore more complex topics and encourage critical thinking. ';
    }
  }
  
  // Time-based guidance
  if (currentTime) {
    const hour = currentTime.getHours();
    if (hour < 12) {
      guidance += 'Morning topics might include energy, growth, or new beginnings. ';
    } else if (hour < 18) {
      guidance += 'Afternoon topics could focus on exploration, discovery, or active learning. ';
    } else {
      guidance += 'Evening topics might be about reflection, stories, or calming activities. ';
    }
  }
  
  return guidance;
}
