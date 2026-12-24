/** A wedding certificate in Markdown, for the couple to keep. */
export function certificate(world, wedding) {
  if (wedding.status !== 'married') throw new Error('Only married couples get a certificate');
  const name = (id) => world.agents.get(id).name;
  const [a, b] = wedding.couple.map(name);
  return `# Certificate of marriage

**${a}** and **${b}**

were married on day ${wedding.date}, at ${wedding.plan.venue.label},
by **${name(wedding.officiant)}**.

## Their vows

${wedding.couple.map((id) => `> ${wedding.vows[id]}\n>\n> *${name(id)}*`).join('\n\n')}

## The day

- Food: ${wedding.plan.food.label}
- Music: ${wedding.plan.music.label}
- Dress: ${wedding.plan.dress.label}
- Witnessed by: ${wedding.guests.map(name).join(', ') || 'nobody but the officiant'}

*Seed ${world.seed}, certificate ${wedding.id}.*
`;
}
