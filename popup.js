// Chrome local storage keeps the list available after the popup closes and
// after the browser is restarted. This key is the single storage entry used
// for all saved shopping items.
const STORAGE_KEY = "snapstachItems";

// This order is used when drawing category groups, so the displayed lists
// follow the same order as the category selector in the popup.
const CATEGORIES = ["Books", "Clothes", "Shoes", "Electronics", "Pets", "Health"];

// Cache references to the popup elements so the functions below can update
// the preview, form, status message, and shopping list.
const form = document.querySelector("#save-form");
const categorySelect = document.querySelector("#category");
const shoppingList = document.querySelector("#shopping-list");
const emptyState = document.querySelector("#empty-state");
const statusMessage = document.querySelector("#status");
const saveButton = document.querySelector("#save-item");
const itemPreview = document.querySelector("#item-preview");

// Keep the active tab details while the popup is open. The title and URL are
// used both for the preview and for the saved list entry.
let currentTab = null;

// The HTML script is deferred, so the popup elements exist by this point.
// Load the current page preview and previously saved entries as the popup opens.
document.addEventListener("DOMContentLoaded", initializePopup);

// Use the form submit event so clicking the button or pressing Enter follows
// the same save flow.
form.addEventListener("submit", saveCurrentTab);

/**
 * Initializes the popup by getting the active tab and rendering stored items.
 * The activeTab permission allows this extension to read the active tab after
 * the user opens the popup. Chrome exposes the page's document title as tab.title.
 */
async function initializePopup() {
    await loadCurrentTab();
    await renderSavedItems();
}

/**
 * Reads the active tab's title and URL, then displays a shortened title in
 * the preview. Browser internal pages may not provide a normal web URL, but
 * the title can still be previewed; saving is validated separately.
 */
async function loadCurrentTab() {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        currentTab = tab ?? null;

        const title = currentTab?.title?.trim();
        itemPreview.textContent = title
            ? truncateName(title)
            : "The current page title is unavailable.";
        itemPreview.title = title || "";
    } catch (error) {
        currentTab = null;
        itemPreview.textContent = "Could not read the current page title.";
        console.error("SnapStach could not read the current tab:", error);
    }
}

/**
 * Loads the saved list from Chrome's persistent local storage. If storage is
 * empty or the stored value is not an array, return an empty list instead.
 */
async function getSavedItems() {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    return Array.isArray(result[STORAGE_KEY]) ? result[STORAGE_KEY] : [];
}

/**
 * Rebuilds the visible shopping list from storage. Each category with at
 * least one saved item gets its own heading and nested list. DOM nodes and
 * textContent are used instead of injecting HTML strings, so page titles are
 * displayed as text.
 */
async function renderSavedItems() {
    try {
        const items = await getSavedItems();
        shoppingList.replaceChildren();

        // Create an empty group for each supported category, then put saved
        // entries into the matching group. Keeping the original storage index
        // lets each delete button remove the correct item from the stored array.
        const groupedItems = new Map(CATEGORIES.map((category) => [category, []]));
        items.forEach((item, index) => {
            // Skip malformed entries so one bad storage value does not prevent
            // the rest of the shopping list from being shown.
            if (typeof item?.url !== "string" || typeof item?.category !== "string") {
                return;
            }

            // If an older or manually edited entry has an unknown category,
            // place it under Other so it remains visible and can be deleted.
            const category = groupedItems.has(item.category) ? item.category : "Other";
            if (!groupedItems.has(category)) groupedItems.set(category, []);
            groupedItems.get(category).push({ item, index });
        });

        for (const [categoryName, categoryItems] of groupedItems) {
            // Do not show empty groups; this keeps the popup compact while
            // ensuring every saved item appears under its category.
            if (categoryItems.length === 0) continue;

            const group = document.createElement("section");
            group.className = "category-group";

            const heading = document.createElement("h3");
            heading.className = "category-heading";
            heading.textContent = categoryName;

            const categoryList = document.createElement("ul");
            categoryList.className = "category-list";

            for (const { item, index } of categoryItems) {
                const row = document.createElement("li");
                row.className = "shopping-item";

                const link = document.createElement("a");
                link.className = "item-link";
                link.href = item.url;
                link.target = "_blank";
                link.rel = "noopener noreferrer";

                // New entries store the browser tab's title. Older entries
                // without a title fall back to their URL so they stay usable.
                const savedTitle = typeof item.title === "string" && item.title.trim()
                    ? item.title.trim()
                    : item.url;
                link.textContent = truncateName(savedTitle);
                link.title = savedTitle;

                // The local icon font supplies the delete glyph. Its accessible
                // name still comes from aria-label for screen reader users.
                const deleteButton = document.createElement("button");
                deleteButton.className = "delete-item";
                deleteButton.type = "button";
                deleteButton.setAttribute("aria-label", `Delete ${savedTitle}`);
                deleteButton.title = "Delete item";
                deleteButton.textContent = "\uE001";
                deleteButton.addEventListener("click", () => deleteItem(index));

                row.append(link, deleteButton);
                categoryList.append(row);
            }

            group.append(heading, categoryList);
            shoppingList.append(group);
        }

        // Hide the empty message whenever at least one category group is shown.
        emptyState.hidden = shoppingList.children.length > 0;
    } catch (error) {
        showStatus("Could not load your saved items.");
        console.error("SnapStach could not load saved items:", error);
    }
}

/**
 * Permanently deletes one saved entry from Chrome local storage, then redraws
 * the list so the removed item disappears immediately from the popup.
 */
async function deleteItem(itemIndex) {
    try {
        const items = await getSavedItems();
        if (itemIndex < 0 || itemIndex >= items.length) return;

        items.splice(itemIndex, 1);
        await chrome.storage.local.set({ [STORAGE_KEY]: items });
        await renderSavedItems();
        showStatus("Item deleted.");
    } catch (error) {
        showStatus("Could not delete this item. Please try again.");
        console.error("SnapStach could not delete the saved item:", error);
    }
}

/**
 * Saves the active page URL with the selected category and the page title.
 * The title is truncated before storing so the preview and list use the same
 * maximum 50-character item name. chrome.storage.local persists across popup
 * closes, page refreshes, and browser restarts.
 */
async function saveCurrentTab(event) {
    event.preventDefault();
    setBusy(true);
    showStatus("");

    try {
        // Refresh tab details at save time in case the active page changed while
        // the popup was open.
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        currentTab = tab ?? null;

        if (!currentTab?.url || !/^https?:\/\//i.test(currentTab.url)) {
            showStatus("This page does not have a saveable web address.");
            return;
        }

        const category = categorySelect.value;
        if (!category) {
            showStatus("Choose a category before saving.");
            return;
        }

        const title = currentTab.title?.trim() || currentTab.url;
        const items = await getSavedItems();
        const newItem = {
            category,
            url: currentTab.url,
            title: truncateName(title),
            savedAt: Date.now()
        };

        // Store a fresh array containing the old entries and the new one.
        await chrome.storage.local.set({ [STORAGE_KEY]: [...items, newItem] });
        await renderSavedItems();
        showStatus("Item saved.");
    } catch (error) {
        showStatus("Could not save this item. Please try again.");
        console.error("SnapStach could not save the current tab:", error);
    } finally {
        setBusy(false);
    }
}

/**
 * Limits item names to 50 characters. Long titles use three dots as the final
 * characters, keeping the displayed result at exactly 50 characters.
 */
function truncateName(name) {
    const maximumLength = 50;
    if (name.length <= maximumLength) return name;
    return `${name.slice(0, maximumLength - 3)}...`;
}

/** Prevents duplicate clicks while an asynchronous save is in progress. */
function setBusy(isBusy) {
    saveButton.disabled = isBusy;
    saveButton.textContent = isBusy ? "Saving…" : "Save Item";
}

/** Shows a short status or error message below the save button. */
function showStatus(message) {
    statusMessage.textContent = message;
}
