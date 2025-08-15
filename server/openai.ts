import OpenAI from "openai";
import { encoding_for_model } from "tiktoken";
import { loadPricing } from "../config/model_pricing.json";

if (!process.env.OPENAI_API_KEY) {
  throw new Error('OPENAI_API_KEY environment variable is required');
}

const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface ChatOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
}

interface TokenEstimate {
  promptTokens: number;
  estimatedCompletionTokens: number;
  totalTokens: number;
  costMinor: number; // cost in cents
}

interface ChatResponse {
  content: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    costMinor: number;
  };
  latencyMs: number;
}

class OpenAIService {
  private pricing: any;

  constructor() {
    this.loadPricingConfig();
  }

  private async loadPricingConfig() {
    try {
      const fs = await import('fs');
      const pricingData = JSON.parse(fs.readFileSync('./config/model_pricing.json', 'utf8'));
      this.pricing = pricingData;
    } catch (error) {
      console.error('Failed to load pricing config:', error);
      // Fallback pricing for gpt-4o (current as of 2024)
      this.pricing = {
        models: {
          "gpt-4o": {
            input_per_1k: 0.005,
            output_per_1k: 0.015
          },
          "gpt-4": {
            input_per_1k: 0.03,
            output_per_1k: 0.06
          },
          "gpt-3.5-turbo": {
            input_per_1k: 0.001,
            output_per_1k: 0.002
          }
        }
      };
    }
  }

  private getModelPricing(model: string) {
    return this.pricing.models[model] || this.pricing.models["gpt-4o"];
  }

  private countTokens(messages: ChatMessage[], model: string): number {
    try {
      const encoding = encoding_for_model(model as any);
      let totalTokens = 0;
      
      for (const message of messages) {
        // Add tokens for role and content
        totalTokens += encoding.encode(message.role).length;
        totalTokens += encoding.encode(message.content).length;
        totalTokens += 4; // Every message follows <im_start>{role/name}\n{content}<im_end>\n
      }
      
      totalTokens += 2; // Every reply is primed with <im_start>assistant
      encoding.free();
      
      return totalTokens;
    } catch (error) {
      console.error('Error counting tokens with tiktoken:', error);
      // Fallback: estimate 4 characters per token
      const text = messages.map(m => m.role + m.content).join('');
      return Math.ceil(text.length / 4);
    }
  }

  private calculateCost(promptTokens: number, completionTokens: number, model: string): number {
    const pricing = this.getModelPricing(model);
    const promptCost = (promptTokens / 1000) * pricing.input_per_1k;
    const completionCost = (completionTokens / 1000) * pricing.output_per_1k;
    return Math.round((promptCost + completionCost) * 100); // Convert to cents
  }

  async estimateTokens(messages: ChatMessage[], model = 'gpt-4o', compressionMode = 'balanced'): Promise<TokenEstimate> {
    const promptTokens = this.countTokens(messages, model);
    
    // Estimate completion tokens based on prompt length and model
    let estimatedCompletionTokens = Math.min(Math.max(promptTokens * 0.5, 50), 1000);
    
    // Apply compression estimation
    let adjustedPromptTokens = promptTokens;
    if (compressionMode !== 'off') {
      const compressionRatio = this.getCompressionRatio(compressionMode);
      adjustedPromptTokens = Math.round(promptTokens * (1 - compressionRatio));
    }
    
    const totalTokens = adjustedPromptTokens + estimatedCompletionTokens;
    const costMinor = this.calculateCost(adjustedPromptTokens, estimatedCompletionTokens, model);
    
    return {
      promptTokens: adjustedPromptTokens,
      estimatedCompletionTokens,
      totalTokens,
      costMinor
    };
  }

  private getCompressionRatio(mode: string): number {
    switch (mode) {
      case 'aggressive': return 0.35; // 35% savings
      case 'balanced': return 0.22; // 22% savings
      case 'lossless': return 0.10; // 10% savings
      default: return 0;
    }
  }

  async sendChat(messages: ChatMessage[], options: ChatOptions = {}): Promise<ChatResponse> {
    const startTime = Date.now();
    
    const {
      model = 'gpt-4o', // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      temperature = 0.7,
      maxTokens,
      stream = false
    } = options;

    try {
      const response = await openai.chat.completions.create({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: false, // For now, disable streaming for simplicity
      });

      const latencyMs = Date.now() - startTime;
      const choice = response.choices[0];
      
      if (!choice?.message?.content) {
        throw new Error('No response content from OpenAI');
      }

      const usage = response.usage;
      if (!usage) {
        throw new Error('No usage data from OpenAI');
      }

      const costMinor = this.calculateCost(
        usage.prompt_tokens,
        usage.completion_tokens,
        model
      );

      return {
        content: choice.message.content,
        usage: {
          promptTokens: usage.prompt_tokens,
          completionTokens: usage.completion_tokens,
          totalTokens: usage.total_tokens,
          costMinor
        },
        latencyMs
      };

    } catch (error: any) {
      console.error('OpenAI API error:', error);
      
      if (error.status === 429) {
        throw new Error('Rate limit exceeded. Please try again later.');
      } else if (error.status === 401) {
        throw new Error('Invalid OpenAI API key.');
      } else if (error.status === 400) {
        throw new Error('Invalid request to OpenAI API.');
      }
      
      throw new Error(`OpenAI API error: ${error.message}`);
    }
  }

  // For streaming responses (future implementation)
  async sendChatStream(messages: ChatMessage[], options: ChatOptions = {}) {
    // TODO: Implement streaming response
    throw new Error('Streaming not yet implemented');
  }
}

export const openaiService = new OpenAIService();
