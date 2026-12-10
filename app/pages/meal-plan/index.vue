<script setup lang="ts">
type Option = { id: string; name: string }
type RecipeOption = { id: string; name: string }
type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack'

const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack']
const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
}

const supabase = useSupabaseClient()
const { data: space } = await useCurrentSpace()

const { data: recipeOptions } = await useAsyncData('meal-plan-recipe-options', async () => {
  const { data, error } = await supabase.from('recipes').select('id, name').is('deleted_at', null).order('name')
  if (error) throw error
  return data as RecipeOption[]
})

function startOfWeek(date: Date): Date {
  const d = new Date(date)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)) // back up to Monday
  d.setHours(0, 0, 0, 0)
  return d
}
function toDateKey(date: Date): string {
  return date.toLocaleDateString('en-CA') // YYYY-MM-DD in local time, not UTC
}
// "T00:00:00" forces local-time parsing - new Date("YYYY-MM-DD") alone is
// parsed as UTC midnight, which renders as the wrong calendar day in any
// timezone behind UTC
function fromDateKey(dateKey: string): Date {
  return new Date(`${dateKey}T00:00:00`)
}
function isToday(date: Date): boolean {
  return toDateKey(date) === toDateKey(new Date())
}

const weekAnchor = ref(startOfWeek(new Date()))
const weekDays = computed(() =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekAnchor.value)
    d.setDate(d.getDate() + i)
    return d
  }),
)
const weekStartKey = computed(() => toDateKey(weekDays.value[0]!))
const weekEndKey = computed(() => toDateKey(weekDays.value[6]!))
const weekRangeLabel = computed(() => {
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return `${fmt(weekDays.value[0]!)} – ${fmt(weekDays.value[6]!)}`
})

function goToPreviousWeek() {
  const d = new Date(weekAnchor.value)
  d.setDate(d.getDate() - 7)
  weekAnchor.value = d
}
function goToNextWeek() {
  const d = new Date(weekAnchor.value)
  d.setDate(d.getDate() + 7)
  weekAnchor.value = d
}
function goToToday() {
  weekAnchor.value = startOfWeek(new Date())
}

const { data: mealPlans, refresh } = await useAsyncData(
  'meal-plans',
  async () => {
    const { data, error } = await supabase
      .from('meal_plans')
      .select('id, planned_date, meal_slot, notes, is_cooked, recipe:recipes(id, name)')
      .gte('planned_date', weekStartKey.value)
      .lte('planned_date', weekEndKey.value)
      .order('created_at')
    if (error) throw error
    return data
  },
  { watch: [weekStartKey, weekEndKey] },
)

function entriesFor(dateKey: string, slot: MealSlot) {
  return (mealPlans.value ?? []).filter((m) => m.planned_date === dateKey && m.meal_slot === slot)
}

const error = ref('')

const addMealOpen = ref(false)
const addDate = ref('')
const addSlot = ref<MealSlot>('dinner')
const addRecipe = ref<RecipeOption | null>(null)
const addNotes = ref('')
const addingMeal = ref(false)

const addDateLabel = computed(() =>
  addDate.value
    ? fromDateKey(addDate.value).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
    : '',
)

function openAddMeal(dateKey: string, slot: MealSlot) {
  addDate.value = dateKey
  addSlot.value = slot
  addRecipe.value = null
  addNotes.value = ''
  addMealOpen.value = true
}

async function submitAddMeal() {
  if (addingMeal.value || !addRecipe.value || !space.value) return
  addingMeal.value = true
  const { error: insertError } = await supabase.from('meal_plans').insert({
    space_id: space.value.id,
    recipe_id: addRecipe.value.id,
    planned_date: addDate.value,
    meal_slot: addSlot.value,
    notes: addNotes.value.trim() || null,
  })
  addingMeal.value = false
  if (insertError) {
    error.value = insertError.message
    return
  }
  addMealOpen.value = false
  await refresh()
}

async function toggleCooked(id: string, isCooked: boolean) {
  await supabase.from('meal_plans').update({ is_cooked: !isCooked }).eq('id', id)
  await refresh()
}

async function removeMeal(id: string) {
  await supabase.from('meal_plans').delete().eq('id', id)
  await refresh()
}

// --- generate a grocery list from this week's plan - reuses the same
// per-ingredient merge/provenance logic as the single-recipe "add to list"
// flow on the recipe page, just applied once per planned occurrence (a
// recipe planned twice this week needs its ingredients added twice) ---

const { addIngredientsToList } = useAddIngredientsToList()

const { data: activeLists } = await useAsyncData('meal-plan-active-lists', async () => {
  const { data, error: fetchError } = await supabase
    .from('lists')
    .select('id, name')
    .eq('status', 'active')
    .is('deleted_at', null)
    .order('name')
  if (fetchError) throw fetchError
  return data
})

const generateListOpen = ref(false)
const groceryListPicker = ref<Option | null>(null)
const generatingList = ref(false)
const generateListError = ref('')
const generateListResult = ref('')

function onCreateGroceryListOption(searchTerm: string) {
  groceryListPicker.value = { id: '', name: searchTerm }
}

function openGenerateList() {
  groceryListPicker.value = null
  generateListError.value = ''
  generateListResult.value = ''
  generateListOpen.value = true
}

async function generateGroceryList() {
  if (generatingList.value || !groceryListPicker.value || !groceryListPicker.value.name.trim() || !space.value) return
  generateListError.value = ''
  generateListResult.value = ''
  generatingList.value = true

  const entries = (mealPlans.value ?? []).filter((m) => m.recipe)
  if (entries.length === 0) {
    generatingList.value = false
    generateListError.value = 'No recipes planned this week.'
    return
  }

  let listId = groceryListPicker.value.id
  const listName = groceryListPicker.value.name.trim()
  if (!listId) {
    const { data, error: insertError } = await supabase
      .from('lists')
      .insert({ space_id: space.value.id, name: listName })
      .select('id, name')
      .single()
    if (insertError || !data) {
      generatingList.value = false
      generateListError.value = insertError?.message ?? 'Failed to create list'
      return
    }
    listId = data.id
    activeLists.value = [...(activeLists.value ?? []), data]
  }

  const recipeIds = [...new Set(entries.map((e) => e.recipe!.id))]
  const { data: allIngredients, error: ingredientsError } = await supabase
    .from('recipe_ingredients')
    .select('recipe_id, quantity, item:items!recipe_ingredients_item_id_fkey(id, name), unit:units(id)')
    .in('recipe_id', recipeIds)
  if (ingredientsError) {
    generatingList.value = false
    generateListError.value = ingredientsError.message
    return
  }

  const ingredientsByRecipe = new Map<string, NonNullable<typeof allIngredients>>()
  for (const ing of allIngredients ?? []) {
    const existing = ingredientsByRecipe.get(ing.recipe_id)
    if (existing) existing.push(ing)
    else ingredientsByRecipe.set(ing.recipe_id, [ing])
  }

  let totalAdded = 0
  let totalMerged = 0
  for (const entry of entries) {
    if (!entry.recipe) continue
    const recipeIngredients = ingredientsByRecipe.get(entry.recipe.id) ?? []
    const { added, merged } = await addIngredientsToList(listId, entry.recipe.id, recipeIngredients)
    totalAdded += added
    totalMerged += merged
  }

  generatingList.value = false
  generateListResult.value = `Added to "${listName}": ${totalAdded} new, ${totalMerged} merged.`
  groceryListPicker.value = null
}
</script>

<template>
  <div class="mx-auto max-w-6xl">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h1 class="text-lg font-semibold">Meal Plan</h1>
      <div class="flex flex-wrap items-center gap-2">
        <UButton size="sm" variant="ghost" icon="i-lucide-chevron-left" @click="goToPreviousWeek" />
        <UButton size="sm" variant="outline" @click="goToToday">Today</UButton>
        <span class="text-muted text-sm">{{ weekRangeLabel }}</span>
        <UButton size="sm" variant="ghost" icon="i-lucide-chevron-right" @click="goToNextWeek" />
        <UButton size="sm" variant="outline" icon="i-lucide-shopping-cart" @click="openGenerateList">
          Generate grocery list
        </UButton>
      </div>
    </div>

    <p v-if="error" class="mb-4 text-sm text-red-500">{{ error }}</p>

    <div class="grid grid-cols-1 gap-3 lg:grid-cols-7">
      <div
        v-for="day in weekDays"
        :key="toDateKey(day)"
        class="rounded border border-default p-3"
        :class="{ 'border-primary': isToday(day) }"
      >
        <p class="mb-2 text-sm font-semibold" :class="{ 'text-primary': isToday(day) }">
          {{ day.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) }}
        </p>

        <div v-for="slot in SLOTS" :key="slot" class="mb-3">
          <div class="mb-1 flex items-center justify-between">
            <span class="text-muted text-xs font-medium">{{ SLOT_LABELS[slot] }}</span>
            <UButton
              size="xs"
              variant="ghost"
              icon="i-lucide-plus"
              title="Add a recipe"
              @click="openAddMeal(toDateKey(day), slot)"
            />
          </div>
          <ul class="flex flex-col gap-1">
            <li
              v-for="entry in entriesFor(toDateKey(day), slot)"
              :key="entry.id"
              class="flex items-center justify-between gap-1 rounded bg-elevated px-2 py-1 text-sm"
            >
              <NuxtLink
                v-if="entry.recipe"
                :to="`/recipes/${entry.recipe.id}`"
                class="truncate hover:text-primary"
                :class="{ 'text-muted line-through': entry.is_cooked }"
              >
                {{ entry.recipe.name }}
              </NuxtLink>
              <span v-else class="text-muted truncate italic">Deleted recipe</span>
              <div class="flex shrink-0 items-center gap-0.5">
                <UButton
                  size="xs"
                  variant="ghost"
                  :icon="entry.is_cooked ? 'i-lucide-rotate-ccw' : 'i-lucide-check'"
                  :title="entry.is_cooked ? 'Mark not cooked' : 'Mark cooked'"
                  @click="toggleCooked(entry.id, entry.is_cooked)"
                />
                <UButton size="xs" variant="ghost" color="error" icon="i-lucide-x" @click="removeMeal(entry.id)" />
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <UModal v-model:open="addMealOpen" title="Add to meal plan">
      <template #body>
        <div class="flex flex-col gap-3">
          <p class="text-muted text-sm">{{ addDateLabel }} · {{ SLOT_LABELS[addSlot] }}</p>
          <AutoCloseInputMenu
            v-model="addRecipe"
            :items="recipeOptions ?? []"
            label-key="name"
            placeholder="Choose a recipe"
            class="w-full"
          />
          <UInput v-model="addNotes" placeholder="Notes (optional)" />
          <div class="flex gap-2">
            <UButton :loading="addingMeal" :disabled="!addRecipe" @click="submitAddMeal">Add</UButton>
            <UButton variant="ghost" :disabled="addingMeal" @click="addMealOpen = false">Cancel</UButton>
          </div>
        </div>
      </template>
    </UModal>

    <UModal v-model:open="generateListOpen" title="Generate grocery list">
      <template #body>
        <div class="flex flex-col gap-3">
          <p class="text-muted text-sm">
            Pulls every ingredient from the recipes planned for {{ weekRangeLabel }} into one list, consolidating
            quantities and noting which recipe each came from.
          </p>
          <AutoCloseInputMenu
            v-model="groceryListPicker"
            :items="activeLists ?? []"
            create-item
            label-key="name"
            placeholder="Pick or name a list"
            class="w-full"
            @create="onCreateGroceryListOption"
          />
          <p v-if="generateListError" class="text-sm text-red-500">{{ generateListError }}</p>
          <p v-if="generateListResult" class="text-muted text-sm">{{ generateListResult }}</p>
          <div class="flex gap-2">
            <UButton :loading="generatingList" :disabled="!groceryListPicker" @click="generateGroceryList">
              Generate
            </UButton>
            <UButton variant="ghost" :disabled="generatingList" @click="generateListOpen = false">Close</UButton>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
