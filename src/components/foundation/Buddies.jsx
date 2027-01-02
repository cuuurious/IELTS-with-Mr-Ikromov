/* The names of the two pets. Their pictures and everything they do: src/components/pets (2 Jan 2027). */
export const BUDDY = {
  luna: { name: 'Luna', animal: 'bunny', her: 'she' },
  rex: { name: 'Rex', animal: 'wolf', her: 'he' },
}

// The student's buddy with the name they gave it (migration_179), or Luna / Rex.
export const buddyOf = (key, petName) => (BUDDY[key] ? { ...BUDDY[key], name: petName || BUDDY[key].name } : null)
