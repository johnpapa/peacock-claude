// Prints the two drawings of a pet the mod makes: the small one on a nudge and the large one beside the message box.
// Usage: bun pet.ts <repo> <cat|dog|penguin|redpanda> <color>
const [repo, pet, color] = process.argv.slice(2)
const { petNudgeSvg, petSvg } = await import(`${repo}/hooks/backdrop.ts`)
console.log(JSON.stringify({ small: petNudgeSvg(pet, 'bold', color, false), large: petSvg(pet, 'bold', color) }))
export {}
