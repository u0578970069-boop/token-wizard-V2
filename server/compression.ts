interface CompressionResult {
  messages: Array<{ role: string; content: string }>;
  stats: {
    originalTokens: number;
    compressedTokens: number;
    ratio: number;
    timeTaken: number;
    bypassReason?: string;
  };
}

interface CompressionOptions {
  mode: 'aggressive' | 'balanced' | 'lossless' | 'off';
  minLength?: number;
  similarityThreshold?: number;
}

class CompressionService {
  async compressMessages(
    messages: Array<{ role: string; content: string }>,
    mode: string = 'balanced'
  ): Promise<CompressionResult> {
    const startTime = Date.now();
    
    if (mode === 'off') {
      return {
        messages,
        stats: {
          originalTokens: this.estimateTokens(messages),
          compressedTokens: this.estimateTokens(messages),
          ratio: 0,
          timeTaken: 0
        }
      };
    }

    const originalTokens = this.estimateTokens(messages);
    
    // Check guardrails
    const bypassReason = this.checkGuardrails(messages);
    if (bypassReason) {
      return {
        messages,
        stats: {
          originalTokens,
          compressedTokens: originalTokens,
          ratio: 0,
          timeTaken: Date.now() - startTime,
          bypassReason
        }
      };
    }

    // Apply compression based on mode
    const compressedMessages = await this.applyCompression(messages, mode);
    const compressedTokens = this.estimateTokens(compressedMessages);
    const ratio = 1 - (compressedTokens / originalTokens);

    return {
      messages: compressedMessages,
      stats: {
        originalTokens,
        compressedTokens,
        ratio,
        timeTaken: Date.now() - startTime
      }
    };
  }

  private checkGuardrails(messages: Array<{ role: string; content: string }>): string | null {
    // Skip compression for very short prompts
    const totalLength = messages.reduce((acc, msg) => acc + msg.content.length, 0);
    if (totalLength < 100) {
      return 'prompt_too_short';
    }

    // Skip compression for code or JSON content
    const hasCode = messages.some(msg => 
      msg.content.includes('```') || 
      msg.content.includes('function') ||
      msg.content.includes('{') && msg.content.includes('}') ||
      msg.content.includes('SELECT') ||
      msg.content.includes('import ')
    );
    
    if (hasCode) {
      return 'contains_code';
    }

    return null;
  }

  private async applyCompression(
    messages: Array<{ role: string; content: string }>,
    mode: string
  ): Promise<Array<{ role: string; content: string }>> {
    // For MVP, implement simple text compression techniques
    // In production, this would use LLMLingua or similar service
    
    return messages.map(message => ({
      ...message,
      content: this.compressText(message.content, mode)
    }));
  }

  private compressText(text: string, mode: string): string {
    let compressed = text;

    switch (mode) {
      case 'aggressive':
        // Remove most filler words, excessive punctuation, redundancy
        compressed = compressed
          .replace(/\b(the|a|an|and|or|but|in|on|at|to|for|of|with|by)\b/gi, '')
          .replace(/[.,;:!?]+/g, ' ')
          .replace(/\s+/g, ' ')
          .replace(/\b(very|really|quite|somewhat|rather)\b/gi, '')
          .trim();
        break;
        
      case 'balanced':
        // Remove some filler words and redundancy while preserving meaning
        compressed = compressed
          .replace(/\b(very|really|quite)\b/gi, '')
          .replace(/\s+/g, ' ')
          .replace(/[.]{2,}/g, '.')
          .trim();
        break;
        
      case 'lossless':
        // Minimal compression - just remove extra whitespace
        compressed = compressed
          .replace(/\s+/g, ' ')
          .trim();
        break;
    }

    // Ensure we don't compress too aggressively
    if (compressed.length < text.length * 0.3) {
      return text; // Fallback if compression is too aggressive
    }

    return compressed;
  }

  private estimateTokens(messages: Array<{ role: string; content: string }>): number {
    // Simple token estimation: ~4 characters per token
    const totalText = messages.reduce((acc, msg) => acc + msg.role + msg.content, '');
    return Math.ceil(totalText.length / 4);
  }

  // Future: Implement semantic similarity checking
  private async checkSemanticSimilarity(original: string, compressed: string): Promise<number> {
    // Placeholder for embedding-based similarity
    // Would use OpenAI embeddings or similar
    return 0.95; // Assume high similarity for now
  }
}

export const compressionService = new CompressionService();
