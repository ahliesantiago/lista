type IngredientForList = {
  item: { id: string; name: string } | null
  quantity: number | null
  unit: { id: string } | null
}

// shared by the single-recipe "add to list" flow (recipes/[id]/index.vue)
// and the meal-plan "generate grocery list from this week" flow - merges
// into an existing line when the item+unit already matches on that list,
// otherwise adds a new line, and always records a list_item_sources row so
// the provenance breakdown stays honest even when nothing could be summed.
// Ingredients with no linked master item are skipped (no item_id to key a
// list_items row off).
export function useAddIngredientsToList() {
  const supabase = useSupabaseClient()

  async function addIngredientsToList(listId: string, recipeId: string, ingredients: IngredientForList[]) {
    let added = 0
    let merged = 0

    for (const ing of ingredients) {
      if (!ing.item) continue
      const { data: existingRows } = await supabase
        .from('list_items')
        .select('id, amount, unit_id')
        .eq('list_id', listId)
        .eq('item_id', ing.item.id)
        .is('deleted_at', null)
      const existing = existingRows?.[0]

      let listItemId: string
      if (existing) {
        const unitsMatch = (existing.unit_id ?? null) === (ing.unit?.id ?? null)
        if (unitsMatch && (existing.amount != null || ing.quantity != null)) {
          const newAmount = (existing.amount ?? 0) + (ing.quantity ?? 0)
          await supabase.from('list_items').update({ amount: newAmount }).eq('id', existing.id)
        }
        if (unitsMatch) merged++
        listItemId = existing.id
      } else {
        const { data: newRow } = await supabase
          .from('list_items')
          .insert({
            list_id: listId,
            item_id: ing.item.id,
            name: ing.item.name,
            amount: ing.quantity,
            unit_id: ing.unit?.id ?? null,
          })
          .select('id')
          .single()
        if (!newRow) continue
        listItemId = newRow.id
        added++
      }

      await supabase.from('list_item_sources').insert({
        list_item_id: listItemId,
        recipe_id: recipeId,
        quantity: ing.quantity,
        unit_id: ing.unit?.id ?? null,
      })
    }

    return { added, merged }
  }

  return { addIngredientsToList }
}
