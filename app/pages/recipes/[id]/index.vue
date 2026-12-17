<script setup lang="ts">
import draggable from 'vuedraggable'

type Option = { id: string; name: string; plural_name?: string | null; aka?: string | null }
type EquipmentSource = 'item' | 'appliance' | 'furniture'
type EquipmentOption = { id: string; name: string; source: EquipmentSource }
type CategoryOption = { id: string; name: string; parent_id: string | null }
type UnitOption = {
  id: string
  name_singular: string
  name_plural: string
  abbrev_singular: string | null
  abbrev_plural: string | null
}
const UNIT_FILTER_FIELDS = ['name_singular', 'name_plural', 'abbrev_singular', 'abbrev_plural']
const ITEM_FILTER_FIELDS = ['name', 'plural_name', 'aka']
const MAX_CATEGORIES = 2
const MAX_SUBCATEGORIES = 2

const route = useRoute()
const recipeId = route.params.id as string

const supabase = useSupabaseClient()
const { data: space } = await useCurrentSpace()

const { data: recipe } = await useAsyncData(`recipe-${recipeId}`, async () => {
  const { data, error } = await supabase
    .from('recipes')
    .select(`
      id, name, description, image_url, source_url, servings,
      prep_time_minutes, cook_time_minutes, total_time_minutes,
      is_favorite, is_interested,
      recipe_category_links(recipe_categories(id, name, parent_id)),
      recipe_tag_links(recipe_tags(id, name)),
      recipe_equipment(
        item:items(id, name),
        appliance:appliances(id, name),
        furniture:furniture(id, name)
      )
    `)
    .eq('id', recipeId)
    .is('deleted_at', null)
    .single()
  if (error) throw error
  return data
})

const pageEntityName = usePageEntityName()
watchEffect(() => {
  pageEntityName.value = recipe.value?.name ?? null
})
onUnmounted(() => {
  pageEntityName.value = null
})

const { data: steps, refresh: refreshSteps } = await useAsyncData(`recipe-steps-${recipeId}`, async () => {
  const { data, error } = await supabase
    .from('recipe_steps')
    .select('id, step_number, instruction')
    .eq('recipe_id', recipeId)
    .order('step_number')
  if (error) throw error
  return data
})

const { data: ingredients, refresh: refreshIngredients } = await useAsyncData(
  `recipe-ingredients-${recipeId}`,
  async () => {
    const { data, error } = await supabase
      .from('recipe_ingredients')
      .select(`
        id, name, quantity, note, sort_order,
        item:items!recipe_ingredients_item_id_fkey(id, name),
        unit:units(id, name_singular, name_plural),
        recipe_ingredient_alternatives(item:items(id, name))
      `)
      .eq('recipe_id', recipeId)
      .order('sort_order')
    if (error) throw error
    return data
  },
)

function ingredientDisplayName(ing: { name: string; item: { name: string } | null }) {
  return ing.item?.name ?? ing.name
}

const { data: categoryOptions } = await useAsyncData('recipe-category-options', async () => {
  const { data, error } = await supabase
    .from('recipe_categories')
    .select('id, name, parent_id')
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return data as CategoryOption[]
})
const topLevelCategoryOptions = computed(() => categoryOptions.value?.filter((c) => !c.parent_id) ?? [])

const tagOptions = ref<Option[]>([])
const { data: tagOptionsInitial } = await useAsyncData('recipe-tag-options', async () => {
  const { data, error } = await supabase.from('recipe_tags').select('id, name').is('deleted_at', null).order('name')
  if (error) throw error
  return data
})
tagOptions.value = tagOptionsInitial.value ?? []

// "equipment" is just items/appliances/furniture flagged is_equipment -
// merge all three into one picker, each option tagged with which table it
// actually lives in so creating/linking new equipment can route correctly
const equipmentOptions = ref<EquipmentOption[]>([])
const { data: equipmentOptionsInitial } = await useAsyncData('equipment-options', async () => {
  const [itemsRes, appliancesRes, furnitureRes] = await Promise.all([
    supabase.from('items').select('id, name').eq('is_equipment', true).is('deleted_at', null).order('name'),
    supabase.from('appliances').select('id, name').eq('is_equipment', true).is('deleted_at', null).order('name'),
    supabase.from('furniture').select('id, name').eq('is_equipment', true).is('deleted_at', null).order('name'),
  ])
  if (itemsRes.error) throw itemsRes.error
  if (appliancesRes.error) throw appliancesRes.error
  if (furnitureRes.error) throw furnitureRes.error
  const options: EquipmentOption[] = [
    ...itemsRes.data.map((i) => ({ id: i.id, name: i.name, source: 'item' as const })),
    ...appliancesRes.data.map((a) => ({ id: a.id, name: a.name, source: 'appliance' as const })),
    ...furnitureRes.data.map((f) => ({ id: f.id, name: f.name, source: 'furniture' as const })),
  ]
  return options.sort((a, b) => a.name.localeCompare(b.name))
})
equipmentOptions.value = equipmentOptionsInitial.value ?? []

const itemOptions = ref<Option[]>([])
const { data: itemOptionsInitial } = await useAsyncData('item-options', async () => {
  const { data, error } = await supabase
    .from('items')
    .select('id, name, plural_name, aka')
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return data
})
itemOptions.value = itemOptionsInitial.value ?? []

const { data: unitOptions } = await useAsyncData('unit-options', async () => {
  const { data, error } = await supabase
    .from('units')
    .select('id, name_singular, name_plural, abbrev_singular, abbrev_plural')
    .is('deleted_at', null)
    .order('name_singular')
  if (error) throw error
  return data as UnitOption[]
})
const { createUnit } = useUnitCreation(space, unitOptions)

function unitLabel(unit: { name_singular: string; name_plural: string } | null, amount: number | null) {
  if (!unit) return ''
  return amount != null && amount !== 1 ? unit.name_plural : unit.name_singular
}

// --- editable header ---

const name = ref(recipe.value?.name ?? '')
const description = ref(recipe.value?.description ?? '')
const imageUrl = ref(recipe.value?.image_url ?? '')
const servings = ref(recipe.value?.servings ?? '')
const prepTime = ref<number | null>(recipe.value?.prep_time_minutes ?? null)
const cookTime = ref<number | null>(recipe.value?.cook_time_minutes ?? null)
const totalTime = ref<number | null>(recipe.value?.total_time_minutes ?? null)
// dedicated refs (not read/written on `recipe.value` directly) so toggling
// is always instantly reactive, same as every other editable field here
const isFavorite = ref(recipe.value?.is_favorite ?? false)
const isInterested = ref(recipe.value?.is_interested ?? false)

const viewMode = ref<'view' | 'edit'>(route.query.new === '1' ? 'edit' : 'view')
const imageLoadFailed = ref(false)
watch(imageUrl, () => {
  imageLoadFailed.value = false
})

const linkedCategories = recipe.value?.recipe_category_links.map((rc) => rc.recipe_categories!) ?? []
const selectedCategories = ref<CategoryOption[]>(linkedCategories.filter((c) => !c.parent_id))
const selectedSubcategories = ref<CategoryOption[]>(linkedCategories.filter((c) => c.parent_id))
const recipeTags = ref<Option[]>(recipe.value?.recipe_tag_links.map((rt) => rt.recipe_tags!) ?? [])
function equipmentOptionFor(re: { item: Option | null; appliance: Option | null; furniture: Option | null }): EquipmentOption {
  if (re.item) return { id: re.item.id, name: re.item.name, source: 'item' }
  if (re.appliance) return { id: re.appliance.id, name: re.appliance.name, source: 'appliance' }
  return { id: re.furniture!.id, name: re.furniture!.name, source: 'furniture' }
}
const recipeEquipment = ref<EquipmentOption[]>(recipe.value?.recipe_equipment.map(equipmentOptionFor) ?? [])

const subcategoryOptions = computed(() => {
  const parentIds = new Set(selectedCategories.value.map((c) => c.id))
  return categoryOptions.value?.filter((c) => c.parent_id && parentIds.has(c.parent_id)) ?? []
})

async function saveRecipeField(patch: Record<string, unknown>) {
  await supabase.from('recipes').update(patch).eq('id', recipeId)
}

async function toggleFavorite() {
  isFavorite.value = !isFavorite.value
  await saveRecipeField({ is_favorite: isFavorite.value })
}

async function toggleInterested() {
  isInterested.value = !isInterested.value
  await saveRecipeField({ is_interested: isInterested.value })
}

watch(selectedCategories, async (newVal, oldVal) => {
  if (newVal.length > MAX_CATEGORIES) {
    selectedCategories.value = newVal.slice(0, MAX_CATEGORIES)
    return
  }
  const parentIds = new Set(newVal.map((c) => c.id))
  selectedSubcategories.value = selectedSubcategories.value.filter(
    (s) => s.parent_id && parentIds.has(s.parent_id),
  )
  const added = newVal.filter((c) => !oldVal.some((o) => o.id === c.id))
  const removed = oldVal.filter((o) => !newVal.some((c) => c.id === o.id))
  if (added.length > 0) {
    await supabase
      .from('recipe_category_links')
      .insert(added.map((c) => ({ recipe_id: recipeId, category_id: c.id })))
  }
  for (const r of removed) {
    await supabase.from('recipe_category_links').delete().eq('recipe_id', recipeId).eq('category_id', r.id)
  }
})

watch(selectedSubcategories, async (newVal, oldVal) => {
  if (newVal.length > MAX_SUBCATEGORIES) {
    selectedSubcategories.value = newVal.slice(0, MAX_SUBCATEGORIES)
    return
  }
  const added = newVal.filter((c) => !oldVal.some((o) => o.id === c.id))
  const removed = oldVal.filter((o) => !newVal.some((c) => c.id === o.id))
  if (added.length > 0) {
    await supabase
      .from('recipe_category_links')
      .insert(added.map((c) => ({ recipe_id: recipeId, category_id: c.id })))
  }
  for (const r of removed) {
    await supabase.from('recipe_category_links').delete().eq('recipe_id', recipeId).eq('category_id', r.id)
  }
})

watch(recipeTags, async (newVal, oldVal) => {
  const added = newVal.filter((t) => !oldVal.some((o) => o.id === t.id))
  const removed = oldVal.filter((o) => !newVal.some((t) => t.id === o.id))
  if (added.length > 0) {
    await supabase.from('recipe_tag_links').insert(added.map((t) => ({ recipe_id: recipeId, tag_id: t.id })))
  }
  for (const r of removed) {
    await supabase.from('recipe_tag_links').delete().eq('recipe_id', recipeId).eq('tag_id', r.id)
  }
})

watch(recipeEquipment, async (newVal, oldVal) => {
  const added = newVal.filter((e) => !oldVal.some((o) => o.id === e.id))
  const removed = oldVal.filter((o) => !newVal.some((e) => e.id === o.id))
  if (added.length > 0) {
    await supabase.from('recipe_equipment').insert(
      added.map((e) => ({
        recipe_id: recipeId,
        item_id: e.source === 'item' ? e.id : null,
        appliance_id: e.source === 'appliance' ? e.id : null,
        furniture_id: e.source === 'furniture' ? e.id : null,
      })),
    )
  }
  for (const r of removed) {
    const column = r.source === 'item' ? 'item_id' : r.source === 'appliance' ? 'appliance_id' : 'furniture_id'
    await supabase.from('recipe_equipment').delete().eq('recipe_id', recipeId).eq(column, r.id)
  }
})

const { onCreateCategoryOption, onCreateSubcategoryOption } = useCategoryCreation(
  'recipe_categories',
  space,
  categoryOptions,
  selectedCategories,
  selectedSubcategories,
)

async function onCreateTagOption(searchTerm: string) {
  if (!space.value) return
  const { data, error: insertError } = await supabase
    .from('recipe_tags')
    .insert({ space_id: space.value.id, name: searchTerm })
    .select('id, name')
    .single()
  if (insertError || !data) return
  tagOptions.value.push(data)
  recipeTags.value.push(data)
}

// new equipment created inline here always lands as an appliance - the
// most common case (most "equipment" is a physical kitchen appliance), and
// matches the system default for migrated equipment. Anything that's
// really a plain item or furniture can be flagged is_equipment there
// instead and will show up in this picker like any other option.
async function onCreateEquipmentOption(searchTerm: string) {
  if (!space.value) return
  const { data, error: insertError } = await supabase
    .from('appliances')
    .insert({ space_id: space.value.id, name: searchTerm, is_equipment: true })
    .select('id, name')
    .single()
  if (insertError || !data) return
  const option: EquipmentOption = { id: data.id, name: data.name, source: 'appliance' }
  equipmentOptions.value.push(option)
  recipeEquipment.value.push(option)
}

async function deleteRecipe() {
  await supabase.from('recipes').update({ deleted_at: new Date().toISOString() }).eq('id', recipeId)
  await navigateTo('/recipes')
}

// --- add to list (merges into an existing line when the item+unit already
// matches on that list, otherwise adds a new line; always records a
// list_item_sources row so the provenance breakdown stays honest even when
// units didn't match and nothing could be summed) ---

const { data: activeLists } = await useAsyncData('pantry-active-lists', async () => {
  const { data, error } = await supabase
    .from('lists')
    .select('id, name')
    .eq('status', 'active')
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return data
})

const { addIngredientsToList } = useAddIngredientsToList()

const listPicker = ref<Option | null>(null)
const addingToList = ref(false)
const addToListError = ref('')
const addToListResult = ref('')

function onCreateListOption(searchTerm: string) {
  listPicker.value = { id: '', name: searchTerm }
}

async function addRecipeToList() {
  if (!space.value || !listPicker.value || !listPicker.value.name.trim() || !ingredients.value) return
  addToListError.value = ''
  addToListResult.value = ''
  addingToList.value = true

  let listId = listPicker.value.id
  const listName = listPicker.value.name.trim()
  if (!listId) {
    const { data, error: insertError } = await supabase
      .from('lists')
      .insert({ space_id: space.value.id, name: listName })
      .select('id, name')
      .single()
    if (insertError || !data) {
      addingToList.value = false
      addToListError.value = insertError?.message ?? 'Failed to create list'
      return
    }
    listId = data.id
    activeLists.value = [...(activeLists.value ?? []), data]
  }

  const { added, merged } = await addIngredientsToList(listId, recipeId, ingredients.value)

  addingToList.value = false
  addToListResult.value = `Added to "${listName}": ${added} new, ${merged} merged.`
  listPicker.value = null
}

// --- mark as cooked: deduct each ingredient from matching pantry stock,
// exact item+unit match only - no conversion, mismatches are skipped ---
// also logs a meal_plans row for today so "last cooked"/cook-frequency
// below stays accurate even for a cook that was never scheduled on the
// meal planner - that table is the single source both features read from

const markingCooked = ref(false)
const markCookedResult = ref('')
const markCookedOpen = ref(false)
const cookedDate = ref(new Date().toLocaleDateString('en-CA'))
watch(markCookedOpen, (open) => {
  if (open) cookedDate.value = new Date().toLocaleDateString('en-CA')
})

const { data: cookHistory, refresh: refreshCookHistory } = await useAsyncData(
  `recipe-cook-history-${recipeId}`,
  async () => {
    const { data, error } = await supabase
      .from('meal_plans')
      .select('planned_date')
      .eq('recipe_id', recipeId)
      .eq('is_cooked', true)
      .order('planned_date', { ascending: false })
    if (error) throw error
    return data
  },
)
const lastCookedDate = computed(() => cookHistory.value?.[0]?.planned_date ?? null)
const cookCount = computed(() => cookHistory.value?.length ?? 0)
function formatPlannedDate(dateKey: string) {
  // "T00:00:00" forces local-time parsing - new Date("YYYY-MM-DD") alone is
  // parsed as UTC midnight, which renders as the wrong calendar day in any
  // timezone behind UTC
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

async function markAsCooked() {
  if (!ingredients.value || !space.value) return
  markingCooked.value = true
  markCookedResult.value = ''
  let deducted = 0
  let skipped = 0

  for (const ing of ingredients.value) {
    if (!ing.item || ing.quantity == null) {
      skipped++
      continue
    }
    let query = supabase.from('inventory_items').select('id, quantity').eq('item_id', ing.item.id).is('deleted_at', null)
    query = ing.unit?.id ? query.eq('unit_id', ing.unit.id) : query.is('unit_id', null)
    const { data: matches } = await query
    const match = matches?.[0]

    if (match && match.quantity != null) {
      const next = Math.max(0, match.quantity - ing.quantity)
      await supabase.from('inventory_items').update({ quantity: next }).eq('id', match.id)
      deducted++
    } else {
      skipped++
    }
  }

  await supabase.from('meal_plans').insert({
    space_id: space.value.id,
    recipe_id: recipeId,
    planned_date: cookedDate.value,
    is_cooked: true,
  })
  await refreshCookHistory()

  markingCooked.value = false
  markCookedOpen.value = false
  markCookedResult.value = `Deducted ${deducted} of ${ingredients.value.length} ingredients from pantry; ${skipped} skipped — no matching stock or unit.`
}

// --- ingredients ---

type Ingredient = NonNullable<typeof ingredients.value>[number]

const ingredientItem = ref<Option | null>(null)
const ingredientConfirmed = ref(false)
const ingredientQuantity = ref<number | null>(null)
const ingredientUnitId = ref<string | null>(null)
const ingredientNote = ref('')
const ingredientAlternatives = ref<Option[]>([])
const ingredientError = ref('')

async function onCreateIngredientUnit(searchTerm: string) {
  const unit = await createUnit(searchTerm)
  if (unit) ingredientUnitId.value = unit.id
}

const { resolveItem } = useResolveMasterItem()

function resetIngredientForm() {
  ingredientItem.value = null
  ingredientConfirmed.value = false
  ingredientQuantity.value = null
  ingredientUnitId.value = null
  ingredientNote.value = ''
  ingredientAlternatives.value = []
  ingredientError.value = ''
}

async function addIngredient() {
  if (!ingredientItem.value || !ingredientItem.value.name.trim()) return
  ingredientError.value = ''
  const { itemId, name: resolvedName } = await resolveItem(
    space.value!.id,
    ingredientItem.value,
    ingredientConfirmed.value,
    itemOptions
  )
  const { data, error: insertError } = await supabase
    .from('recipe_ingredients')
    .insert({
      recipe_id: recipeId,
      item_id: itemId,
      name: resolvedName,
      quantity: ingredientQuantity.value,
      unit_id: ingredientUnitId.value,
      note: ingredientNote.value.trim() || null,
      sort_order: ingredients.value?.length ?? 0,
    })
    .select('id')
    .single()
  if (insertError || !data) {
    ingredientError.value = insertError?.message ?? 'Failed to add ingredient'
    return
  }
  if (ingredientAlternatives.value.length > 0) {
    await supabase.from('recipe_ingredient_alternatives').insert(
      ingredientAlternatives.value.map((alt) => ({ recipe_ingredient_id: data.id, item_id: alt.id })),
    )
  }
  resetIngredientForm()
  await refreshIngredients()
}

async function deleteIngredient(id: string) {
  await supabase.from('recipe_ingredients').delete().eq('id', id)
  await refreshIngredients()
}

const editingIngredientId = ref<string | null>(null)
const editIngredientItem = ref<Option | null>(null)
const editIngredientConfirmed = ref(false)
const editIngredientQuantity = ref<number | null>(null)
const editIngredientUnitId = ref<string | null>(null)
const editIngredientNote = ref('')
const editIngredientAlternatives = ref<Option[]>([])

async function onCreateEditIngredientUnit(searchTerm: string) {
  const unit = await createUnit(searchTerm)
  if (unit) editIngredientUnitId.value = unit.id
}

function startEditIngredient(ing: Ingredient) {
  editingIngredientId.value = ing.id
  editIngredientItem.value = ing.item ? { id: ing.item.id, name: ing.item.name } : { id: '', name: ing.name }
  editIngredientConfirmed.value = !!ing.item
  editIngredientQuantity.value = ing.quantity
  editIngredientUnitId.value = ing.unit?.id ?? null
  editIngredientNote.value = ing.note ?? ''
  editIngredientAlternatives.value = ing.recipe_ingredient_alternatives.map((a) => a.item!)
}

function cancelEditIngredient() {
  editingIngredientId.value = null
}

async function saveEditIngredient(id: string) {
  if (!editIngredientItem.value || !editIngredientItem.value.name.trim()) return
  const { itemId, name } = await resolveItem(
    space.value!.id,
    editIngredientItem.value,
    editIngredientConfirmed.value,
    itemOptions,
  )

  await supabase
    .from('recipe_ingredients')
    .update({
      item_id: itemId,
      name,
      quantity: editIngredientQuantity.value,
      unit_id: editIngredientUnitId.value,
      note: editIngredientNote.value.trim() || null,
    })
    .eq('id', id)
  await supabase.from('recipe_ingredient_alternatives').delete().eq('recipe_ingredient_id', id)
  if (editIngredientAlternatives.value.length > 0) {
    await supabase.from('recipe_ingredient_alternatives').insert(
      editIngredientAlternatives.value.map((alt) => ({ recipe_ingredient_id: id, item_id: alt.id })),
    )
  }
  editingIngredientId.value = null
  await refreshIngredients()
}

let ingredientPersistQueue: Promise<unknown> = Promise.resolve()
function persistIngredientOrder() {
  ingredientPersistQueue = ingredientPersistQueue.then(async () => {
    if (!ingredients.value) return
    await Promise.all(
      ingredients.value.map((ing) =>
        supabase.from('recipe_ingredients').update({ sort_order: ing.sort_order }).eq('id', ing.id),
      ),
    )
  })
}

function onIngredientReorder() {
  if (!ingredients.value) return
  ingredients.value.forEach((ing, i) => {
    ing.sort_order = i
  })
  persistIngredientOrder()
}

// --- steps ---

const newStepText = ref('')

async function addStep() {
  const text = newStepText.value.trim()
  if (!text) return
  const nextNumber = (steps.value?.length ?? 0) + 1
  await supabase.from('recipe_steps').insert({ recipe_id: recipeId, step_number: nextNumber, instruction: text })
  newStepText.value = ''
  await refreshSteps()
}

async function deleteStep(id: string) {
  await supabase.from('recipe_steps').delete().eq('id', id)
  await refreshSteps()
}

/**
 * Reordering through a local-first approach with a
 * promise chain to persist the new order in the background.
 * Each reorder operation updates the local state immediately, and then
 * queues a persistence operation to update the database.
 */
let stepPersistQueue: Promise<unknown> = Promise.resolve()

function persistStepOrder() {
  stepPersistQueue = stepPersistQueue.then(async () => {
    if (!steps.value) return
    await Promise.all(
      steps.value.map((s) => supabase.from('recipe_steps').update({ step_number: s.step_number }).eq('id', s.id)),
    )
  })
}

function moveStep(index: number, direction: -1 | 1) {
  if (!steps.value) return
  const targetIndex = index + direction
  if (targetIndex < 0 || targetIndex >= steps.value.length) return
  // build a fresh array rather than splicing in place - useAsyncData's ref
  // isn't guaranteed to pick up in-place array mutations, only a reassigned
  // .value, which is what was making this only show up after a refetch
  const next = [...steps.value]
  const [moved] = next.splice(index, 1)
  next.splice(targetIndex, 0, moved!)
  next.forEach((s, i) => {
    s.step_number = i + 1
  })
  steps.value = next
  persistStepOrder()
}

const editingStepId = ref<string | null>(null)
const editStepText = ref('')

function startEditStep(step: { id: string; instruction: string }) {
  editingStepId.value = step.id
  editStepText.value = step.instruction
}

function cancelEditStep() {
  editingStepId.value = null
}

async function saveEditStep(id: string) {
  await supabase.from('recipe_steps').update({ instruction: editStepText.value.trim() }).eq('id', id)
  editingStepId.value = null
  await refreshSteps()
}
</script>

<template>
  <div v-if="recipe" class="mx-auto max-w-6xl">
    <div
      class="mb-4 gap-4"
      :class="
        viewMode === 'view'
          ? 'grid grid-cols-1 gap-x-10 lg:grid-cols-2 lg:items-start'
          : 'flex flex-col justify-between sm:flex-row sm:items-start'
      "
    >
      <template v-if="viewMode === 'view'">
        <img
          v-if="recipe.image_url && !imageLoadFailed"
          :src="recipe.image_url"
          alt=""
          decoding="async"
          referrerpolicy="no-referrer"
          class="mb-3 max-h-72 w-full rounded object-cover lg:col-start-1 lg:row-start-1 lg:row-span-6 lg:mb-0"
          @error="imageLoadFailed = true"
        />
        <div class="mb-1 flex items-baseline justify-between gap-2 lg:col-start-2 lg:row-start-1">
          <div class="flex items-baseline gap-1">
            <h1 class="text-lg font-semibold">{{ recipe.name }}</h1>
            <UButton
              size="sm"
              variant="ghost"
              icon="i-lucide-heart"
              :color="isFavorite ? 'error' : 'neutral'"
              @click="toggleFavorite"
            />
            <UButton
              size="sm"
              variant="ghost"
              icon="i-lucide-bookmark"
              :color="isInterested ? 'warning' : 'neutral'"
              @click="toggleInterested"
            />
          </div>
          <a
            v-if="recipe.source_url"
            :href="recipe.source_url"
            target="_blank"
            rel="noopener"
            class="text-primary shrink-0 text-sm underline"
          >
            Source
          </a>
        </div>
        <div class="mb-2 flex flex-wrap gap-1 lg:col-start-2 lg:row-start-2">
          <UBadge v-for="c in selectedCategories" :key="c.id" size="sm" variant="solid">{{ c.name }}</UBadge>
          <UBadge v-for="c in selectedSubcategories" :key="c.id" size="sm" variant="subtle">{{ c.name }}</UBadge>
          <UBadge v-for="t in recipeTags" :key="t.id" size="sm" variant="outline">{{ t.name }}</UBadge>
          <UBadge v-for="e in recipeEquipment" :key="e.id" size="sm" variant="outline" color="neutral">
            {{ e.name }}
          </UBadge>
        </div>
        <p v-if="recipe.description" class="text-muted mb-2 text-sm lg:col-start-2 lg:row-start-3">
          {{ recipe.description }}
        </p>
        <div
          v-if="prepTime || cookTime || totalTime || servings"
          class="text-muted mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm lg:col-start-2 lg:row-start-4"
        >
          <span v-if="prepTime" class="flex items-center gap-1.5">
            <UIcon name="i-lucide-hourglass" class="size-4" />
            Prep <span class="text-default font-medium">{{ prepTime }}m</span>
          </span>
          <span v-if="cookTime" class="flex items-center gap-1.5">
            <UIcon name="i-lucide-flame" class="size-4" />
            Cook <span class="text-default font-medium">{{ cookTime }}m</span>
          </span>
          <span v-if="totalTime" class="flex items-center gap-1.5">
            <UIcon name="i-lucide-clock" class="size-4" />
            Total <span class="text-default font-medium">{{ totalTime }}m</span>
          </span>
          <span v-if="servings" class="flex items-center gap-1.5">
            <UIcon name="i-lucide-users" class="size-4" />
            <span class="text-default font-medium">{{ servings }}</span>
          </span>
        </div>
        <p v-if="lastCookedDate" class="text-muted mb-2 text-sm lg:col-start-2 lg:row-start-5">
          Last cooked {{ formatPlannedDate(lastCookedDate) }} &middot; Cooked {{ cookCount }}
          time{{ cookCount === 1 ? '' : 's' }}
        </p>
      </template>
      <div v-else class="flex-1">
        <UInput v-model="name" class="mb-2 w-full text-lg font-semibold" @blur="saveRecipeField({ name })" />
        <UTextarea
          v-model="description"
          placeholder="Description (optional)"
          class="mb-2 w-full"
          @blur="saveRecipeField({ description: description || null })"
        />
        <UInput
          v-model="imageUrl"
          placeholder="Image URL (optional)"
          class="mb-2 w-full"
          @blur="saveRecipeField({ image_url: imageUrl || null })"
        />
        <a
          v-if="recipe.source_url"
          :href="recipe.source_url"
          target="_blank"
          rel="noopener"
          class="text-primary mb-2 block text-sm underline"
        >
          Source
        </a>
        <div class="mb-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <UFormField label="Prep time" hint="Minutes">
            <UInputNumber
              v-model="prepTime"
              :min="0"
              class="w-full"
              @blur="saveRecipeField({ prep_time_minutes: prepTime })"
            />
          </UFormField>
          <UFormField label="Cook time" hint="Minutes">
            <UInputNumber
              v-model="cookTime"
              :min="0"
              class="w-full"
              @blur="saveRecipeField({ cook_time_minutes: cookTime })"
            />
          </UFormField>
          <UFormField label="Total time" hint="Minutes">
            <UInputNumber
              v-model="totalTime"
              :min="0"
              class="w-full"
              @blur="saveRecipeField({ total_time_minutes: totalTime })"
            />
          </UFormField>
          <UFormField label="Servings">
            <UInput
              v-model="servings"
              class="w-full"
              @blur="saveRecipeField({ servings: servings || null })"
            />
          </UFormField>
        </div>
        <div class="mb-2 flex gap-2">
          <UFormField label="Categories" hint="Up to 2 (optional)" class="flex-1">
            <AutoCloseInputMenu
              v-model="selectedCategories"
              :items="topLevelCategoryOptions"
              multiple
              create-item
              label-key="name"
              class="w-full"
              @create="onCreateCategoryOption"
            />
          </UFormField>
          <UFormField label="Subcategories" hint="Up to 2 (optional)" class="flex-1">
            <AutoCloseInputMenu
              v-model="selectedSubcategories"
              :items="subcategoryOptions"
              multiple
              create-item
              label-key="name"
              placeholder="Pick a category first"
              class="w-full"
              @create="onCreateSubcategoryOption"
            />
          </UFormField>
        </div>
        <UFormField label="Tags" hint="Optional" class="mb-2">
          <AutoCloseInputMenu
            v-model="recipeTags"
            :items="tagOptions"
            multiple
            create-item
            label-key="name"
            class="w-full"
            @create="onCreateTagOption"
          />
        </UFormField>
        <UFormField label="Cooking Equipment" hint="Optional">
          <AutoCloseInputMenu
            v-model="recipeEquipment"
            :items="equipmentOptions"
            multiple
            create-item
            label-key="name"
            class="w-full"
            @create="onCreateEquipmentOption"
          />
        </UFormField>
      </div>
      <div
        class="flex shrink-0 flex-col gap-2"
        :class="viewMode === 'view' ? 'items-start lg:col-start-2 lg:row-start-6' : 'items-end'"
      >
        <div class="flex flex-row items-center gap-1">
          <UButton
            size="sm"
            variant="outline"
            :icon="viewMode === 'view' ? 'i-lucide-pencil' : 'i-lucide-check'"
            :title="viewMode === 'view' ? 'Edit' : 'Done editing'"
            @click="viewMode = viewMode === 'view' ? 'edit' : 'view'"
          />
          <UButton
            size="sm"
            variant="outline"
            color="error"
            icon="i-lucide-trash-2"
            title="Delete recipe"
            @click="deleteRecipe"
          />

          <UPopover v-model:open="markCookedOpen">
            <UButton size="sm" variant="outline" :loading="markingCooked">Mark as cooked</UButton>
            <template #content>
              <div class="flex w-56 flex-col gap-2 p-3">
                <UInput v-model="cookedDate" type="date" />
                <UButton size="sm" block :loading="markingCooked" @click="markAsCooked">Confirm</UButton>
              </div>
            </template>
          </UPopover>

          <UButton size="sm" variant="outline" :to="`/recipes/${recipeId}/cook`">Start cooking</UButton>
        </div>
        <p v-if="markCookedResult" class="text-muted max-w-40 text-xs">{{ markCookedResult }}</p>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-x-10 lg:grid-cols-2 lg:items-start">
    <div class="lg:col-start-1">
    <div class="mb-2 flex items-center justify-between gap-2">
      <h2 class="text-lg font-semibold">Ingredients</h2>
      <UPopover>
        <UButton size="sm" variant="outline">Add to list</UButton>
        <template #content>
          <div class="flex w-56 flex-col gap-2 p-3">
            <AutoCloseInputMenu
              v-model="listPicker"
              :items="activeLists ?? []"
              create-item
              label-key="name"
              placeholder="Pick or create a list"
              @create="onCreateListOption"
            />
            <UButton size="sm" block :loading="addingToList" @click="addRecipeToList">Add</UButton>
          </div>
        </template>
      </UPopover>
    </div>
    <p v-if="addToListResult" class="text-muted mb-2 text-right text-xs">{{ addToListResult }}</p>
    <p v-if="addToListError" class="mb-2 text-right text-xs text-red-500">{{ addToListError }}</p>
    <draggable
      v-if="ingredients"
      v-model="ingredients"
      item-key="id"
      tag="ul"
      class="mb-4 flex flex-col gap-2"
      handle=".drag-handle"
      :disabled="viewMode !== 'edit'"
      @change="onIngredientReorder"
    >
      <template #item="{ element: ing }">
        <li class="rounded border border-default px-3 py-2">
          <div v-if="editingIngredientId !== ing.id" class="flex items-center justify-between">
            <span class="flex items-center gap-2">
              <UIcon
                v-if="viewMode === 'edit'"
                name="i-lucide-grip-vertical"
                class="drag-handle text-muted shrink-0 cursor-grab"
              />
              <span>
                <span class="font-medium">{{ ingredientDisplayName(ing) }}</span>
                <span v-if="ing.quantity != null" class="text-muted ml-1 text-sm">
                  {{ ing.quantity }}<span v-if="ing.unit">{{ ' ' + unitLabel(ing.unit, ing.quantity) }}</span>
                </span>
                <span v-if="ing.note" class="text-muted text-sm">, {{ ing.note }}</span>
                <span v-if="ing.recipe_ingredient_alternatives.length > 0" class="text-muted block text-xs">
                  or: {{ ing.recipe_ingredient_alternatives.map((a) => a.item!.name).join(', ') }}
                </span>
              </span>
            </span>
            <div v-if="viewMode === 'edit'" class="flex gap-1">
              <UButton size="sm" variant="ghost" icon="i-lucide-pencil" @click="startEditIngredient(ing)" />
              <UButton
                size="sm"
                variant="ghost"
                color="error"
                icon="i-lucide-trash-2"
                @click="deleteIngredient(ing.id)"
              />
            </div>
          </div>
          <div v-else class="flex flex-col gap-2">
            <RecipeIngredientItemField
              v-model:item="editIngredientItem"
              v-model:confirmed="editIngredientConfirmed"
              :item-options="itemOptions"
            />
            <div class="grid grid-cols-2 gap-2">
              <UInputNumber v-model="editIngredientQuantity" placeholder="Qty" :min="0" :step="0.25" :step-snapping="false" />
              <AutoCloseInputMenu
                v-model="editIngredientUnitId"
                :items="unitOptions ?? []"
                create-item
                value-key="id"
                label-key="name_singular"
                :filter-fields="UNIT_FILTER_FIELDS"
                placeholder="Unit"
                @create="onCreateEditIngredientUnit"
              />
            </div>
            <UInput v-model="editIngredientNote" placeholder="Note (optional)" />
            <AutoCloseInputMenu
              v-model="editIngredientAlternatives"
              :items="itemOptions"
              multiple
              label-key="name"
              :filter-fields="ITEM_FILTER_FIELDS"
              placeholder="Alternatives (optional)"
            />
            <div class="flex gap-2">
              <UButton size="sm" @click="saveEditIngredient(ing.id)">Save</UButton>
              <UButton size="sm" variant="ghost" @click="cancelEditIngredient">Cancel</UButton>
            </div>
          </div>
        </li>
      </template>
    </draggable>
    <p v-if="ingredients && ingredients.length === 0" class="text-muted mb-4 text-sm">No ingredients yet.</p>

    <form
      v-if="viewMode === 'edit'"
      class="mb-6 flex flex-col gap-2 rounded border border-default p-3"
      @submit.prevent="addIngredient"
    >
      <RecipeIngredientItemField
        v-model:item="ingredientItem"
        v-model:confirmed="ingredientConfirmed"
        :item-options="itemOptions"
      />
      <div class="grid grid-cols-2 gap-2">
        <UInputNumber v-model="ingredientQuantity" placeholder="Qty" :min="0" :step="0.25" :step-snapping="false" />
        <AutoCloseInputMenu
          v-model="ingredientUnitId"
          :items="unitOptions ?? []"
          create-item
          value-key="id"
          label-key="name_singular"
          :filter-fields="UNIT_FILTER_FIELDS"
          placeholder="Unit"
          @create="onCreateIngredientUnit"
        />
      </div>
      <UInput v-model="ingredientNote" placeholder="Note (optional)" />
      <AutoCloseInputMenu
        v-model="ingredientAlternatives"
        :items="itemOptions"
        multiple
        label-key="name"
        :filter-fields="ITEM_FILTER_FIELDS"
        placeholder="Alternatives (optional)"
      />
      <p v-if="ingredientError" class="text-sm text-red-500">{{ ingredientError }}</p>
      <UButton type="submit">Add ingredient</UButton>
    </form>
    </div>

    <div class="lg:col-start-2">
    <h2 class="mb-2 text-lg font-semibold">Steps</h2>
    <ul class="mb-4 flex flex-col gap-2">
      <li
        v-for="(step, index) in steps"
        :key="step.id"
        class="rounded border border-default px-3 py-2"
      >
        <div v-if="editingStepId !== step.id" class="flex items-center justify-between gap-2">
          <span><span class="text-muted">{{ index + 1 }}.</span> {{ step.instruction }}</span>
          <div v-if="viewMode === 'edit'" class="flex shrink-0 gap-1">
            <UButton size="sm" variant="ghost" icon="i-lucide-chevron-up" @click="moveStep(index, -1)" />
            <UButton size="sm" variant="ghost" icon="i-lucide-chevron-down" @click="moveStep(index, 1)" />
            <UButton size="sm" variant="ghost" icon="i-lucide-pencil" @click="startEditStep(step)" />
            <UButton
              size="sm"
              variant="ghost"
              color="error"
              icon="i-lucide-trash-2"
              @click="deleteStep(step.id)"
            />
          </div>
        </div>
        <div v-else class="flex flex-col gap-2">
          <UTextarea v-model="editStepText" />
          <div class="flex gap-2">
            <UButton size="sm" @click="saveEditStep(step.id)">Save</UButton>
            <UButton size="sm" variant="ghost" @click="cancelEditStep">Cancel</UButton>
          </div>
        </div>
      </li>
      <li v-if="steps && steps.length === 0" class="text-muted text-sm">No steps yet.</li>
    </ul>

    <form v-if="viewMode === 'edit'" class="flex gap-2" @submit.prevent="addStep">
      <UTextarea v-model="newStepText" placeholder="Add a step..." class="flex-1" />
      <UButton type="submit">Add</UButton>
    </form>
    </div>
    </div>
  </div>
</template>
