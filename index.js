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
      cart: [],
      showCart: false,
      isLoading: false,
      errorMessage: "",
      sortBy: "topic", // "topic" | "location" | "price" | "space"
      sortOrder: "asc", // "asc" | "desc"

      // Checkout form state
      customerName: "",
      customerPhone: "",
      isSubmittingOrder: false,
      checkoutError: "",
      orderConfirmation: ""
    };
  },

  computed: {
    /**
     * Returns a sorted copy of the lessons array without mutating raw data.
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
    },

    /**
     * Total number of spaces currently in the shopping cart.
     */
    cartTotalItems() {
      return this.cart.reduce((sum, item) => sum + item.quantity, 0);
    },

    /**
     * Total price of all spaces currently in the shopping cart.
     */
    cartTotalPrice() {
      return this.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    },

    /**
     * Validates Name using JavaScript Regular Expression (letters and spaces only, non-empty).
     */
    isNameValid() {
      const trimmed = this.customerName.trim();
      return /^[A-Za-z\s]+$/.test(trimmed);
    },

    /**
     * Validates Phone using JavaScript Regular Expression (digits 0-9 only, non-empty).
     */
    isPhoneValid() {
      const trimmed = this.customerPhone.trim();
      return /^[0-9]+$/.test(trimmed);
    },

    /**
     * Checkout button is enabled only when both Name & Phone pass regex validation
     * and the cart has at least 1 item.
     */
    canCheckout() {
      return this.cart.length > 0 && this.isNameValid && this.isPhoneValid;
    }
  },

  methods: {
    /**
     * Fetch #1 (GET): Retrieves all lessons from the Express REST API.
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
    },

    /**
     * Adds 1 space of a lesson to the cart and decreases remaining space by 1.
     */
    addToCart(lesson) {
      if (lesson.space <= 0) {
        return;
      }

      lesson.space -= 1;
      this.orderConfirmation = "";

      const lessonId = lesson._id || lesson.topic;
      const existingItem = this.cart.find((item) => item.lessonId === lessonId);

      if (existingItem) {
        existingItem.quantity += 1;
      } else {
        this.cart.push({
          lessonId,
          topic: lesson.topic,
          location: lesson.location,
          price: lesson.price,
          icon: lesson.icon,
          quantity: 1
        });
      }
    },

    /**
     * Toggles between the Lessons page and the Shopping Cart page.
     */
    toggleCart() {
      this.showCart = !this.showCart;
      this.checkoutError = "";
    },

    /**
     * Removes 1 space of an item from the cart and restores 1 space back to the lesson.
     */
    removeOneFromCart(cartItem) {
      const lesson = this.lessons.find(
        (l) => (l._id || l.topic) === cartItem.lessonId
      );
      if (lesson) {
        lesson.space += 1;
      }

      if (cartItem.quantity > 1) {
        cartItem.quantity -= 1;
      } else {
        this.cart = this.cart.filter((item) => item.lessonId !== cartItem.lessonId);
      }
    },

    /**
     * Removes an entire lesson line from the cart and restores all its spaces back to the lesson.
     */
    removeItemFromCart(cartItem) {
      const lesson = this.lessons.find(
        (l) => (l._id || l.topic) === cartItem.lessonId
      );
      if (lesson) {
        lesson.space += cartItem.quantity;
      }
      this.cart = this.cart.filter((item) => item.lessonId !== cartItem.lessonId);
    },

    /**
     * Submits the order using:
     *   Fetch #2 (POST /orders) to save the order in MongoDB Atlas
     *   Fetch #3 (PUT /lessons/:id) to update remaining spaces in MongoDB Atlas
     */
    submitOrder() {
      if (!this.canCheckout || this.isSubmittingOrder) {
        return;
      }

      this.isSubmittingOrder = true;
      this.checkoutError = "";
      this.orderConfirmation = "";

      const purchasedItems = [...this.cart];
      const orderPayload = {
        name: this.customerName.trim(),
        phone: this.customerPhone.trim(),
        lessonIDs: purchasedItems.map((item) => item.lessonId),
        items: purchasedItems.map((item) => ({
          lessonId: item.lessonId,
          topic: item.topic,
          space: item.quantity
        })),
        totalSpaces: this.cartTotalItems
      };

      // Fetch #2: Save new order with POST
      fetch(`${API_BASE_URL}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderPayload)
      })
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Order save failed with status ${response.status}`);
          }
          return response.json();
        })
        .then((orderResponse) => {
          // Fetch #3: Update available spaces for every purchased lesson with PUT
          const updateRequests = purchasedItems.map((item) => {
            const matchingLesson = this.lessons.find(
              (l) => (l._id || l.topic) === item.lessonId
            );
            const updatedSpace = matchingLesson ? matchingLesson.space : 0;

            return fetch(`${API_BASE_URL}/lessons/${item.lessonId}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ space: updatedSpace })
            }).then((putRes) => {
              if (!putRes.ok) {
                throw new Error(`Failed to update space for ${item.topic}`);
              }
              return putRes.json();
            });
          });

          return Promise.all(updateRequests).then(() => orderResponse);
        })
        .then((orderResponse) => {
          const customer = this.customerName.trim();
          const totalBooked = this.cartTotalItems;
          this.orderConfirmation =
            `Thank you, ${customer}! Your order for ${totalBooked} ` +
            `${totalBooked === 1 ? "space" : "spaces"} has been submitted ` +
            `(Order ID: ${orderResponse.orderId}).`;

          this.cart = [];
          this.customerName = "";
          this.customerPhone = "";
          this.isSubmittingOrder = false;

          // Refresh lessons from MongoDB to guarantee front-end and DB stay synced
          this.fetchLessons();
        })
        .catch((error) => {
          console.error("[Front-End] Checkout error:", error);
          this.checkoutError =
            "Could not complete checkout. Please check that the backend server is running and try again.";
          this.isSubmittingOrder = false;
        });
    },

    /**
     * Dismisses confirmation banner and returns to Lessons page.
     */
    finishAndReturn() {
      this.orderConfirmation = "";
      this.showCart = false;
    }
  },

  mounted() {
    this.fetchLessons();
  }
}).mount("#app");
