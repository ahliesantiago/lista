type UnitOption = {
  id: string
  name_singular: string
  name_plural: string
  abbrev_singular: string | null
  abbrev_plural: string | null
}
type Space = { id: string } | null | undefined

// shared "quick-create" for unit pickers, mirroring useCategoryCreation -
// a unit needs both a singular and plural name, so a quick-created one just
// uses the typed text for both; it can be refined properly later from the
// Units page
export function useUnitCreation(space: Ref<Space>, unitOptions: Ref<UnitOption[] | undefined | null>) {
  const supabase = useSupabaseClient()

  async function createUnit(name: string): Promise<UnitOption | null> {
    if (!space.value) return null
    const trimmed = name.trim()
    if (!trimmed) return null
    const { data, error } = await supabase
      .from('units')
      .insert({ space_id: space.value.id, name_singular: trimmed, name_plural: trimmed, unit_type: 'other' })
      .select('id, name_singular, name_plural, abbrev_singular, abbrev_plural')
      .single()
    if (error || !data) return null
    unitOptions.value = [...(unitOptions.value ?? []), data]
    return data
  }

  return { createUnit }
}
