import { outfitOf, petPic, useClothes } from './pets'

/** A still picture of the new Luna or Rex for small places (cards, the map). It wears what the student bought. */
export default function PetPic({ pet, outfit, label = '', className = '' }) {
  const mine = outfitOf(useClothes())
  return <img src={petPic(pet, `${outfit || mine}-small`)} alt={label} draggable="false" className={`object-contain ${className}`} />
}
