export type PlannedAction =
  | { type: 'tool'; toolName: string; args: Record<string, unknown> }
  | { type: 'refuse'; reason: string };

const KNOWN_COMPONENTS = [
  'Button',
  'TextField',
  'Badge',
  'Card',
  'Switch',
  'ProgressBar',
  'Modal',
  'Alert',
  'IconButton',
  'TextArea',
  'SearchField',
  'Chip',
  'Checkbox',
  'Radio',
  'Avatar',
  'Spinner',
  'Skeleton',
  'Divider',
  'ListItem',
  'Tabs',
  'Slider',
  'Select',
  'Toast',
  'Tooltip',
  'Accordion',
  'EmptyState',
  'Breadcrumbs',
  'Pagination',
  'SegmentedControl',
  'Stepper',
] as const;

const FICTIONAL = ['WizardPanel', 'QuantumTable', 'NeonDock'] as const;

const COMPONENT_PATTERN =
  /\b(Button|TextField|Badge|Card|Switch|ProgressBar|Modal|Alert|IconButton|TextArea|SearchField|Chip|Checkbox|Radio|Avatar|Spinner|Skeleton|Divider|ListItem|Tabs|Slider|Select|Toast|Tooltip|Accordion|EmptyState|Breadcrumbs|Pagination|SegmentedControl|Stepper|WizardPanel|QuantumTable|NeonDock)\b/i;

function capitaliseComponent(name: string): string {
  const known = KNOWN_COMPONENTS.find((item) => item.toLowerCase() === name.toLowerCase());
  if (known) return known;
  const fictional = FICTIONAL.find((item) => item.toLowerCase() === name.toLowerCase());
  if (fictional) return fictional;
  return name;
}

function mentionedComponent(prompt: string): string | undefined {
  const match = prompt.match(COMPONENT_PATTERN);
  return match ? capitaliseComponent(match[1]) : undefined;
}

/**
 * Deterministic planner for CI and demos.
 * Chooses MCP tools from the prompt without calling a cloud LLM.
 */
export function planActions(prompt: string): PlannedAction[] {
  const text = prompt.trim();
  const lower = text.toLowerCase();
  const component = mentionedComponent(text);

  if (component && FICTIONAL.some((item) => item.toLowerCase() === component.toLowerCase())) {
    return [
      {
        type: 'refuse',
        reason: `"${component}" is not in the design-system catalog. I will not invent an API for it.`,
      },
    ];
  }

  if (
    /\b(token|tokens|colour|color|spacing|space\.|radius|typography)\b/i.test(text) &&
    !/\b(component|button|field|modal|badge|switch|progress|alert|accordion|emptystate|select|tooltip|toast|breadcrumbs|pagination|segmentedcontrol|stepper)\b/i.test(text)
  ) {
    const queryMatch = text.match(/\b(color|colour|space|radius|font|motion|seafoam|ink)\b/i);
    const query = (queryMatch?.[1] ?? 'color').toLowerCase();
    return [
      {
        type: 'tool',
        toolName: 'search_tokens',
        args: { query: query === 'colour' ? 'color' : query },
      },
    ];
  }

  if (/\b(list|available|which components|what components)\b/i.test(lower)) {
    return [{ type: 'tool', toolName: 'list_components', args: {} }];
  }

  if (component && /\b(example|usage|snippet|how (do|to) use|show me)\b/i.test(lower)) {
    return [{ type: 'tool', toolName: 'generate_usage', args: { name: component } }];
  }

  if (component && /\b(props?|api|accept|signature|parameters?)\b/i.test(lower)) {
    return [{ type: 'tool', toolName: 'get_component_api', args: { name: component } }];
  }

  if (component) {
    return [{ type: 'tool', toolName: 'get_component_api', args: { name: component } }];
  }

  if (/\b(list|components)\b/i.test(lower)) {
    return [{ type: 'tool', toolName: 'list_components', args: {} }];
  }

  return [
    {
      type: 'refuse',
      reason:
        'I could not map this request to a known design-system tool. Ask for a component API, usage example, component list, or token search.',
    },
  ];
}
