<script setup lang="ts">
// the shared scrollable area is owned by the layout (app/layouts/default.vue
// sets it), not by this page - pages themselves don't scroll on their own
const scrollContainer = useScrollContainer()

const visible = ref(false)

function onScroll() {
  const el = scrollContainer.value
  // roughly two screens' worth of the container's own height,
  // not a fixed pixel count, so it holds up across very different viewports
  visible.value = !!el && el.scrollTop > el.clientHeight * 2
}

watch(
  scrollContainer,
  (el, oldEl) => {
    oldEl?.removeEventListener('scroll', onScroll)
    el?.addEventListener('scroll', onScroll, { passive: true })
  },
  { immediate: true },
)
onUnmounted(() => {
  scrollContainer.value?.removeEventListener('scroll', onScroll)
})

function scrollToTop() {
  scrollContainer.value?.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <Transition name="scroll-top-fade">
    <UButton
      v-if="visible"
      icon="i-lucide-arrow-up-to-line"
      variant="subtle"
      color="neutral"
      size="lg"
      class="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 rounded-full shadow-md sm:right-8 sm:bottom-24"
      title="Scroll to top"
      @click="scrollToTop"
    />
  </Transition>
</template>

<style scoped>
.scroll-top-fade-enter-active,
.scroll-top-fade-leave-active {
  transition: all 0.18s ease;
}
.scroll-top-fade-enter-from,
.scroll-top-fade-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.9);
}
</style>
