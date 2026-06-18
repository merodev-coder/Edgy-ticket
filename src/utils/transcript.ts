import { Message, Collection } from 'discord.js';

/**
 * Builds an HTML transcript from a collection of Discord messages.
 *
 * Intentionally self-contained HTML (inline styles, base64 avatars via URL)
 * so the file works when opened from anywhere — no external CSS dependencies.
 *
 * TODO: Handle attachments (images, files) by embedding or linking them.
 * For now we just note that an attachment existed.
 */
export function buildTranscript(
  messages: Collection<string, Message>,
  channelName: string,
  guildName: string,
): string {
  // Messages come newest-first from the API, reverse for chronological order
  const sorted = [...messages.values()].reverse();

  const messageHtml = sorted
    .map((msg) => {
      const avatar = msg.author.displayAvatarURL({ size: 64, extension: 'png' });
      const timestamp = msg.createdAt.toISOString();
      const displayName = escapeHtml(msg.author.displayName ?? msg.author.username);
      const tag = msg.author.bot ? '<span class="bot-tag">BOT</span>' : '';

      let content = escapeHtml(msg.content || '');
      // Basic markdown rendering — bold, italic, code
      content = content
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(/`(.+?)`/g, '<code>$1</code>')
        .replace(/\n/g, '<br>');

      // Handle embeds — just render title + description, not the full embed spec
      const embedsHtml = msg.embeds
        .map((embed) => {
          const color = embed.hexColor ?? '#5865f2';
          const title = embed.title ? `<div class="embed-title">${escapeHtml(embed.title)}</div>` : '';
          const desc = embed.description ? `<div class="embed-desc">${escapeHtml(embed.description)}</div>` : '';
          return `<div class="embed" style="border-left: 4px solid ${color};">${title}${desc}</div>`;
        })
        .join('');

      const attachmentsHtml = msg.attachments.size > 0
        ? `<div class="attachments">${msg.attachments.map((a) => `<span class="attachment">📎 ${escapeHtml(a.name ?? 'unknown')}</span>`).join('')}</div>`
        : '';

      return `
        <div class="message">
          <img class="avatar" src="${avatar}" alt="" />
          <div class="message-body">
            <div class="header">
              <span class="username">${displayName}</span>${tag}
              <time datetime="${timestamp}">${new Date(timestamp).toLocaleString()}</time>
            </div>
            ${content ? `<div class="content">${content}</div>` : ''}
            ${embedsHtml}
            ${attachmentsHtml}
          </div>
        </div>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Transcript — ${escapeHtml(channelName)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
      background: #36393f;
      color: #dcddde;
      padding: 20px;
      line-height: 1.5;
    }
    .header-bar {
      background: #2f3136;
      padding: 16px 20px;
      border-radius: 8px;
      margin-bottom: 20px;
      border-left: 4px solid #5865f2;
    }
    .header-bar h1 { font-size: 18px; color: #fff; }
    .header-bar p { font-size: 13px; color: #72767d; margin-top: 4px; }
    .message {
      display: flex;
      gap: 12px;
      padding: 8px 16px;
      border-radius: 4px;
    }
    .message:hover { background: #32353b; }
    .avatar {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      flex-shrink: 0;
      margin-top: 2px;
    }
    .message-body { flex: 1; min-width: 0; }
    .header { display: flex; align-items: baseline; gap: 8px; }
    .username { font-weight: 600; color: #fff; font-size: 15px; }
    .bot-tag {
      background: #5865f2;
      color: #fff;
      font-size: 10px;
      padding: 1px 5px;
      border-radius: 3px;
      font-weight: 600;
      text-transform: uppercase;
    }
    time { font-size: 12px; color: #72767d; }
    .content { margin-top: 4px; word-wrap: break-word; }
    .content code {
      background: #2f3136;
      padding: 2px 6px;
      border-radius: 3px;
      font-size: 13px;
    }
    .embed {
      background: #2f3136;
      padding: 10px 14px;
      border-radius: 4px;
      margin-top: 6px;
      max-width: 520px;
    }
    .embed-title { font-weight: 600; color: #fff; margin-bottom: 4px; }
    .embed-desc { font-size: 14px; }
    .attachments { margin-top: 6px; }
    .attachment {
      background: #2f3136;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 13px;
      margin-right: 6px;
    }
    .footer {
      text-align: center;
      margin-top: 30px;
      padding-top: 16px;
      border-top: 1px solid #40444b;
      font-size: 12px;
      color: #72767d;
    }
  </style>
</head>
<body>
  <div class="header-bar">
    <h1># ${escapeHtml(channelName)}</h1>
    <p>${escapeHtml(guildName)} — ${sorted.length} messages — Generated ${new Date().toISOString()}</p>
  </div>
  ${messageHtml}
  <div class="footer">
    Transcript generated automatically. Messages may be incomplete.
  </div>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
