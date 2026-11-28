/**
 * index.js — Vue.js 3 Front-End Application
 *
 * Strictly uses Vue 3 (no extra JS libraries that duplicate Vue features)
 * and native fetch() Promises (no axios or XMLHttpRequest).
 */

// Automatically uses localhost while developing locally, and your Render URL when deployed.
// Update RENDER_API_URL once your Render backend is live in Phase 8.
const RENDER_API_URL = "https://YOUR-STUDENT-ID-after-school.onrender.com";
const isLocalEnvironment =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1" ||
  window.location.protocol === "file:";

const API_BASE_URL = isLocalEnvironment ? "http://localhost:3000" : RENDER_API_URL;

const { createApp } = Vue;

createApp({
  data() {
    return {
      lessons: [],
      isLoading: false,
      errorMessage: "",
      sortBy: "topic", // "topic" | "location" | "price" | "space"
      sortOrder: "asc" // "asc" | "desc"
    };
  },

  computed: {
    /**
     * Returns a sorted copy of the lessons array without mutating the original list.
     * Supports sorting by Subject (topic), Location, Price, and Spaces in both
     * Ascending and Descending order.
     */
    sortedLessons() {
      const copy = [...this.lessons];
      const field = this.sortBy;
      const direction = this.sortOrder === "asc" ? 1 : -1;

      copy.sort((a, b) => {
        const valA = a[field];
        const valB = b[field];

        if (typeof valA === "number" && typeof valB === "number") {
          return (valA - valB) * direction;
        }

        return String(valA).localeCompare(String(valB)) * direction;
      });

      return copy;
    }
  },

  methods: {
    /**
     * Fetches all lessons from the Express REST API using Promise-based fetch().
     */
    fetchLessons() {
      this.isLoading = true;
      this.errorMessage = "";

      fetch(`${API_BASE_URL}/lessons`)
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Server responded with status ${response.status}`);
          }
          return response.json();
        })
        .then((data) => {
          this.lessons = data;
          this.isLoading = false;
        })
        .catch((error) => {
          console.error("[Front-End] Failed to fetch lessons:", error);
          this.errorMessage =
            `Unable to connect to ${API_BASE_URL}/lessons. Please ensure your Express server is running.`;
          this.isLoading = false;
        });
    },

    /**
     * Builds the URL for lesson artwork served by the Express static file middleware.
     */
    getImageUrl(imageName) {
      return `${API_BASE_URL}/images/${imageName}`;
    }
  },

  mounted() {
    // Load lessons from MongoDB Atlas (via Express) as soon as the page opens
    this.fetchLessons();
  }
}).mount("#app");
