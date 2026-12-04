<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { LocationQueryValue } from "vue-router";
import { DateConverter } from "@selldone/core-js/helper/date/DateConverter";

type CreditNote = {
  id: number;
  number: string;
  issued_at: string;
  invoice_number: string;
  currency: string;
  minor_units: number;
  total_minor: number;
  refund_type: "full" | "partial";
};

const props = defineProps<{
  shopName: string;
  basketId: number | string;
  access: {
    code?: string;
    signature?: LocationQueryValue | LocationQueryValue[];
    timestamp?: LocationQueryValue | LocationQueryValue[];
  };
}>();

const { t, locale } = useI18n({ useScope: "global" });
const notes = ref<CreditNote[] | null>(null);
const busy = ref(false);
const listError = ref<"denied" | "unavailable" | null>(null);
const pdfError = ref(false);
const action = ref<{ id: number; download: boolean } | null>(null);
const preview = ref<{
  note: CreditNote;
  url: string;
  trigger: HTMLElement | null;
} | null>(null);
let requests = new AbortController();

watch(
  [
    () => props.shopName,
    () => props.basketId,
    () => props.access.code,
    () => props.access.signature,
    () => props.access.timestamp,
  ],
  () => {
    requests.abort();
    requests = new AbortController();
    closePreview(false);
    notes.value = null;
    busy.value = false;
    listError.value = null;
    action.value = null;
    pdfError.value = false;
    load();
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  requests.abort();
  closePreview(false);
});

function accessDenied(error: unknown) {
  const status = (error as { response?: { status?: number } })?.response
    ?.status;
  return status === 401 || status === 403 || status === 404;
}

async function load() {
  if (busy.value) return;
  const { signal } = requests;
  busy.value = true;
  try {
    const { data } = await axios.get(
      window.XAPI.GET_ORDER_BASKET_CREDIT_NOTES(props.shopName, props.basketId),
      { params: props.access, signal },
    );
    if (signal.aborted) return;
    if (!Array.isArray(data?.credit_notes))
      throw new Error("Expected credit notes");
    notes.value = data.credit_notes;
    listError.value = null;
  } catch (error) {
    if (signal.aborted) return;
    if (accessDenied(error)) {
      notes.value = null;
      listError.value = "denied";
    } else {
      listError.value = "unavailable";
    }
  } finally {
    if (!signal.aborted) busy.value = false;
  }
}

async function openPdf(note: CreditNote, download: boolean, event?: Event) {
  if (action.value) return;
  const trigger = event?.currentTarget;
  const { signal } = requests;
  action.value = { id: note.id, download };
  pdfError.value = false;
  try {
    const { data } = await axios.get(
      window.XAPI.GET_ORDER_BASKET_CREDIT_NOTE_PDF(
        props.shopName,
        props.basketId,
        note.id,
        download,
      ),
      { params: props.access, signal, responseType: "blob" },
    );
    if (signal.aborted) return;
    if (!(data instanceof Blob) || data.type !== "application/pdf") {
      throw new Error("Expected a credit note PDF");
    }

    const url = URL.createObjectURL(data);
    if (!download) {
      closePreview(false);
      preview.value = {
        note,
        url,
        trigger: trigger instanceof HTMLElement ? trigger : null,
      };
      return;
    }

    const link = document.createElement("a");
    try {
      link.href = url;
      link.download = `${note.number}.pdf`;
      document.body.append(link);
      link.click();
    } finally {
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  } catch (error) {
    if (signal.aborted) return;
    if (accessDenied(error)) {
      closePreview(false);
      notes.value = null;
      listError.value = "denied";
    } else {
      pdfError.value = true;
    }
  } finally {
    if (!signal.aborted) action.value = null;
  }
}

function closePreview(restoreFocus = true) {
  if (!preview.value) return;
  const { url, trigger } = preview.value;
  preview.value = null;
  URL.revokeObjectURL(url);
  if (restoreFocus) nextTick(() => trigger?.isConnected && trigger.focus());
}

function formatAmount(note: CreditNote) {
  return Intl.NumberFormat(locale.value, {
    style: "currency",
    currency: note.currency,
    currencyDisplay: "code",
    minimumFractionDigits: note.minor_units,
    maximumFractionDigits: note.minor_units,
  }).format(note.total_minor / 10 ** note.minor_units);
}

function formatDate(date: string) {
  return DateConverter.GetLocalTimeString(date, 0, true);
}
</script>

<template>
  <section
    v-if="notes?.length || listError"
    class="order-credit-notes text-start"
    :aria-label="t('order_page.credit_notes.title')"
    :aria-busy="busy"
  >
    <v-progress-linear v-if="busy" indeterminate absolute :height="2" />
    <h2 class="order-credit-notes__title text-h6 font-weight-bold">
      <v-icon size="20" aria-hidden="true">request_quote</v-icon>
      {{ t("order_page.credit_notes.title") }}
    </h2>

    <div v-if="listError" class="order-credit-notes__notice" role="alert">
      <v-icon size="18" aria-hidden="true">info_outline</v-icon>
      <p>{{ t(`order_page.credit_notes.${listError}`) }}</p>
      <v-btn
        v-if="listError === 'unavailable'"
        variant="text"
        min-height="44"
        :disabled="busy"
        @click="load"
      >
        {{ t("order_page.credit_notes.retry") }}
      </v-btn>
    </div>

    <ul v-if="notes?.length" class="order-credit-notes__list">
      <li v-for="note in notes" :key="note.id" class="order-credit-notes__row">
        <div class="order-credit-notes__details">
          <strong
            ><bdi>{{ note.number }}</bdi></strong
          >
          <span>
            {{ t("order_page.credit_notes.invoice") }}
            <bdi>{{ note.invoice_number }}</bdi>
          </span>
          <time :datetime="note.issued_at">
            {{
              t("order_page.credit_notes.issued", {
                date: formatDate(note.issued_at),
              })
            }}
          </time>
        </div>
        <div class="order-credit-notes__details">
          <strong
            ><bdi>{{ formatAmount(note) }}</bdi></strong
          >
          <span>{{ t(`order_page.credit_notes.${note.refund_type}`) }}</span>
        </div>
        <div class="order-credit-notes__actions">
          <v-btn
            variant="outlined"
            min-height="44"
            :aria-label="
              t('order_page.credit_notes.preview_named', {
                number: note.number,
              })
            "
            :loading="action?.id === note.id && !action.download"
            :disabled="!!action"
            @click="openPdf(note, false, $event)"
          >
            {{ t("order_page.credit_notes.preview") }}
          </v-btn>
          <v-btn
            variant="text"
            min-height="44"
            :aria-label="
              t('order_page.credit_notes.download_named', {
                number: note.number,
              })
            "
            :loading="action?.id === note.id && action.download"
            :disabled="!!action"
            @click="openPdf(note, true)"
          >
            {{ t("order_page.credit_notes.download") }}
          </v-btn>
        </div>
      </li>
    </ul>

    <div
      v-if="pdfError && !preview"
      class="order-credit-notes__notice"
      role="alert"
    >
      <v-icon size="18" aria-hidden="true">error_outline</v-icon>
      <p>{{ t("order_page.credit_notes.pdf_unavailable") }}</p>
    </div>

    <v-dialog
      :model-value="!!preview"
      max-width="960"
      :aria-label="
        t('order_page.credit_notes.preview_named', {
          number: preview?.note.number,
        })
      "
      @update:model-value="(value) => !value && closePreview()"
    >
      <v-card v-if="preview" class="text-start">
        <v-card-title class="order-credit-notes__dialog-title">
          {{
            t("order_page.credit_notes.preview_named", {
              number: preview.note.number,
            })
          }}
        </v-card-title>
        <v-card-text>
          <iframe
            :src="preview.url"
            :title="
              t('order_page.credit_notes.preview_named', {
                number: preview.note.number,
              })
            "
            referrerpolicy="no-referrer"
            class="order-credit-notes__pdf"
          />
          <p v-if="pdfError" role="alert" class="mt-2">
            {{ t("order_page.credit_notes.pdf_unavailable") }}
          </p>
        </v-card-text>
        <v-card-actions class="flex-wrap ga-2">
          <v-spacer />
          <v-btn variant="text" min-height="44" @click="closePreview()">
            {{ t("global.actions.close") }}
          </v-btn>
          <v-btn
            variant="outlined"
            min-height="44"
            :loading="!!action"
            :disabled="!!action"
            @click="openPdf(preview.note, true)"
          >
            {{ t("order_page.credit_notes.download") }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>

<style lang="scss" scoped>
.order-credit-notes {
  position: relative;
  margin: 16px;
  border: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background-color: rgb(var(--v-theme-surface));

  &__title,
  &__notice {
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding: 12px 16px;
    margin: 0;
  }

  &__notice p {
    flex: 1;
    margin: 0;
  }

  &__list {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  &__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    gap: 12px;
    align-items: center;
    padding: 12px 16px;
    border-block-start: thin solid
      rgba(var(--v-border-color), var(--v-border-opacity));
    overflow-wrap: anywhere;
  }

  &__details {
    display: grid;
    gap: 2px;
    font-size: 0.875rem;
  }

  &__details strong {
    font-size: 1rem;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  &__pdf {
    display: block;
    width: 100%;
    height: min(65dvh, 760px);
    border: 0;
  }

  &__dialog-title {
    white-space: normal;
    overflow-wrap: anywhere;
  }

  @media (max-width: 600px) {
    &__row {
      grid-template-columns: minmax(0, 1fr) minmax(0, auto);
    }

    &__actions {
      grid-column: 1 / -1;
    }
  }
}
</style>
