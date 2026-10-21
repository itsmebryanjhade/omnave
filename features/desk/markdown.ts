export type MarkdownCommand =
  | 'heading'
  | 'bold'
  | 'italic'
  | 'unordered-list'
  | 'ordered-list'
  | 'code';

export interface MarkdownCommandInput {
  command: MarkdownCommand;
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

export interface MarkdownCommandResult {
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

export function applyMarkdownCommand(
  input: MarkdownCommandInput,
): MarkdownCommandResult {
  const { command, text, selectionStart, selectionEnd } = input;
  const start = Math.min(selectionStart, selectionEnd);
  const end = Math.max(selectionStart, selectionEnd);
  const before = text.slice(0, start);
  const selected = text.slice(start, end);
  const after = text.slice(end);

  const isEmpty = start === end;

  switch (command) {
    case 'bold': {
      if (isEmpty) {
        return {
          text: `${before}****${after}`,
          selectionStart: start + 2,
          selectionEnd: start + 2,
        };
      }
      return {
        text: `${before}**${selected}**${after}`,
        selectionStart: start + 2,
        selectionEnd: end + 2,
      };
    }
    case 'italic': {
      if (isEmpty) {
        return {
          text: `${before}**${after}`,
          selectionStart: start + 1,
          selectionEnd: start + 1,
        };
      }
      return {
        text: `${before}*${selected}*${after}`,
        selectionStart: start + 1,
        selectionEnd: end + 1,
      };
    }
    case 'code': {
      if (isEmpty) {
        return {
          text: `${before}\`\`${after}`,
          selectionStart: start + 1,
          selectionEnd: start + 1,
        };
      }
      return {
        text: `${before}\`${selected}\`${after}`,
        selectionStart: start + 1,
        selectionEnd: end + 1,
      };
    }
    case 'heading': {
      if (isEmpty) {
        const placeholder = 'Heading';
        return {
          text: `${before}## ${placeholder}${after}`,
          selectionStart: start + 3,
          selectionEnd: start + 3 + placeholder.length,
        };
      }
      return {
        text: `${before}## ${selected}${after}`,
        selectionStart: start + 3,
        selectionEnd: end + 3,
      };
    }
    case 'unordered-list': {
      if (isEmpty) {
        const placeholder = 'List item';
        return {
          text: `${before}- ${placeholder}${after}`,
          selectionStart: start + 2,
          selectionEnd: start + 2 + placeholder.length,
        };
      }
      return {
        text: `${before}- ${selected}${after}`,
        selectionStart: start + 2,
        selectionEnd: end + 2,
      };
    }
    case 'ordered-list': {
      if (isEmpty) {
        const placeholder = 'List item';
        return {
          text: `${before}1. ${placeholder}${after}`,
          selectionStart: start + 3,
          selectionEnd: start + 3 + placeholder.length,
        };
      }
      return {
        text: `${before}1. ${selected}${after}`,
        selectionStart: start + 3,
        selectionEnd: end + 3,
      };
    }
    default:
      return {
        text,
        selectionStart,
        selectionEnd,
      };
  }
}
