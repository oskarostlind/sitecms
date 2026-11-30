/**
 * Typer för `#imports` (Nuxts alias för auto-importer) när paketet byggs med
 * vanlig tsc utanför en Nuxt-app. Skickas inte med i paketet: i en app löser
 * Nuxt `#imports` själv.
 */
declare module "#imports" {
  export { defineNuxtPlugin, refreshNuxtData, useAsyncData, useRequestFetch, useRequestHeaders, useState } from "nuxt/app";
}
