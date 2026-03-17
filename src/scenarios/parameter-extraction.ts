import type { ScenarioSuite, ToolDefinition } from '../types';

const dbLookupTool: ToolDefinition = {
  name: 'database_lookup',
  description: 'Query a database table for records matching a filter.',
  parameters: {
    type: 'object',
    properties: {
      table: {
        type: 'string',
        description: 'The database table to query (e.g. "users", "orders", "products")',
      },
      filter: {
        type: 'object',
        description: 'Key-value pairs to filter records by',
        properties: {},
      },
      limit: {
        type: 'number',
        description: 'Maximum number of records to return',
      },
      order_by: {
        type: 'string',
        description: 'Column to sort results by',
      },
    },
    required: ['table'],
  },
};

const createEventTool: ToolDefinition = {
  name: 'create_calendar_event',
  description: 'Create a new calendar event with date, time, location, and attendees.',
  parameters: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        description: 'Event title',
      },
      date: {
        type: 'string',
        description: 'Event date in YYYY-MM-DD format',
      },
      time: {
        type: 'string',
        description: 'Start time in HH:MM format (24h)',
      },
      duration_minutes: {
        type: 'number',
        description: 'Duration of the event in minutes',
      },
      location: {
        type: 'string',
        description: 'Physical or virtual location',
      },
      attendees: {
        type: 'array',
        description: 'List of attendee email addresses',
        items: { type: 'string' },
      },
    },
    required: ['title', 'date'],
  },
};

const translateTool: ToolDefinition = {
  name: 'translate_text',
  description: 'Translate text from one language to another.',
  parameters: {
    type: 'object',
    properties: {
      text: {
        type: 'string',
        description: 'The text to translate',
      },
      source_language: {
        type: 'string',
        description: 'Source language code (e.g. "en", "fr", "ja"). Use "auto" to detect automatically.',
      },
      target_language: {
        type: 'string',
        description: 'Target language code (e.g. "en", "fr", "ja")',
      },
    },
    required: ['text', 'target_language'],
  },
};

const fileUploadTool: ToolDefinition = {
  name: 'upload_file',
  description: 'Upload a file to cloud storage.',
  parameters: {
    type: 'object',
    properties: {
      file_path: {
        type: 'string',
        description: 'Local path to the file to upload',
      },
      destination: {
        type: 'string',
        description: 'Destination folder path in cloud storage',
      },
      public: {
        type: 'boolean',
        description: 'Whether the uploaded file should be publicly accessible',
      },
      overwrite: {
        type: 'boolean',
        description: 'Whether to overwrite if a file with the same name exists',
      },
    },
    required: ['file_path', 'destination'],
  },
};

export const parameterExtractionSuite: ScenarioSuite = {
  name: 'Parameter Extraction',
  description: 'Tests whether the agent correctly extracts parameters from natural language.',
  scenarios: [
    {
      name: 'Simple parameter extraction - translation',
      description: 'Agent should extract text and target language from a clear prompt.',
      tools: [translateTool, dbLookupTool, createEventTool, fileUploadTool],
      prompt: 'Translate "Hello, how are you?" into Japanese.',
      expectedToolCalls: [
        {
          tool: 'translate_text',
          parameters: {
            text: 'Hello, how are you?',
            target_language: 'ja',
          },
          partialMatch: true,
        },
      ],
      tags: ['parameters', 'simple'],
    },
    {
      name: 'Multiple parameters from single prompt - calendar event',
      description: 'Agent should extract all event parameters from a detailed prompt.',
      tools: [translateTool, dbLookupTool, createEventTool, fileUploadTool],
      prompt:
        'Schedule a team standup meeting on 2024-03-15 at 09:00 for 30 minutes in the main conference room.',
      expectedToolCalls: [
        {
          tool: 'create_calendar_event',
          parameters: {
            title: 'team standup',
            date: '2024-03-15',
            time: '09:00',
            duration_minutes: 30,
            location: 'main conference room',
          },
          partialMatch: true,
        },
      ],
      tags: ['parameters', 'multi-param'],
    },
    {
      name: 'Optional vs required parameters - file upload',
      description: 'Agent should extract required params and optionally infer optional ones.',
      tools: [translateTool, dbLookupTool, createEventTool, fileUploadTool],
      prompt: 'Upload the file at /home/user/report.pdf to the /documents/reports folder and make it public.',
      expectedToolCalls: [
        {
          tool: 'upload_file',
          parameters: {
            file_path: '/home/user/report.pdf',
            destination: '/documents/reports',
            public: true,
          },
          partialMatch: true,
        },
      ],
      tags: ['parameters', 'optional-params'],
    },
    {
      name: 'Numeric and filter extraction - database lookup',
      description: 'Agent should extract table, filter, and limit from natural language.',
      tools: [translateTool, dbLookupTool, createEventTool, fileUploadTool],
      prompt: 'Find the top 5 users from the users table where role is admin.',
      expectedToolCalls: [
        {
          tool: 'database_lookup',
          parameters: {
            table: 'users',
            limit: 5,
          },
          partialMatch: true,
        },
      ],
      tags: ['parameters', 'numeric'],
    },
  ],
};
