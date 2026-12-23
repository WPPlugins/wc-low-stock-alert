=== Low Stock Alert for WooCommerce ===
Contributors: tarikulalways
Tags: woocommerce, low stock, stock alert, out of stock, inventory
Requires at least: 5.8
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 3.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

WooCommerce low stock and out of stock alerts by email, Slack, Discord or webhook. One alert per stock change, not one per order.

== Description ==

https://www.youtube.com/watch?v=nQrvRRpEObw

**Low Stock Alert for WooCommerce** watches your inventory and tells the right people when a product is running low, sells out or goes on backorder, so you can restock before you lose the sale.

It does not send the same warning again and again. An alert goes out when a product **crosses** into a new stock state, then a cooldown keeps it quiet.

🌐 [Website](https://lowstock.vercel.app/?utm_source=wordpress.org&utm_medium=readme&utm_campaign=plugin-page&utm_content=website) · 📖 [Documentation](https://lowstock.vercel.app/documentation/?utm_source=wordpress.org&utm_medium=readme&utm_campaign=plugin-page&utm_content=documentation) · 💬 [Support](https://wordpress.org/support/plugin/wc-low-stock-alert/?utm_source=wordpress.org&utm_medium=readme&utm_campaign=plugin-page&utm_content=support) · ⭐ [Pro plans](https://lowstock.vercel.app/pricing/?utm_source=wordpress.org&utm_medium=readme&utm_campaign=plugin-page&utm_content=pricing)

### 🎯 Why store owners use it

* 📦 **Catches every stock change** – orders, manual edits, CSV imports, POS syncs and REST API updates
* 🔕 **Less inbox noise** – one alert per state change, with a 6 hour cooldown by default
* 👥 **Reaches the right people** – send to shop managers, administrators or extra email addresses
* 💬 **Meets your team where it works** – email, Slack, Discord or a signed webhook
* 📊 **Shows what is going on** – a dashboard with a 7, 30 and 90 day alert chart

### ✨ Free features

**Stock alerts**

* Low stock, out of stock and backorder alerts
* Optional back in stock alert
* Works with simple and variable products, and names the exact variation
* Uses WooCommerce's own per-product **Low stock threshold**

**Alert rule**

* One global alert rule
* Apply it to all products, chosen products or categories
* AND / OR conditions on stock quantity, price, stock status, category and tag
* Send instantly, or as a daily or weekly digest

**Notifications**

* Branded WooCommerce email with your store's header and footer
* Administrator and Shop Manager roles, plus 2 extra email addresses
* Free add-ons: **Slack**, **Discord**, **Webhooks** and **Reports & Analytics**

**Store friendly**

* Compatible with High-Performance Order Storage (HPOS)
* Never changes your stock quantities
* Light and dark admin themes

### 🚀 Pro features

Pro is a separate plugin that runs on top of the free one. [See Pro plans](https://lowstock.vercel.app/pricing/?utm_source=wordpress.org&utm_medium=readme&utm_campaign=plugin-page&utm_content=pricing).

* Unlimited alert rules, ordered by priority
* Rules for tags and single variations
* Products screen to edit thresholds in bulk and mute products
* Any user role, unlimited recipients and recipients per rule
* Notification logs with filters, retry and CSV export
* Twilio SMS and Custom Webhook Events add-ons
* Automatic webhook retries, Discord role mentions and more Slack settings
* CSV file attached to the report email

### ⚙️ How it works

1. **Detect** – a product's stock changes, from any source.
2. **Match** – the plugin finds the alert rule that applies.
3. **Deliver** – if the product is newly low, out of stock or on backorder, your recipients are notified.

== Installation ==

= From your dashboard =

1. Go to **Plugins → Add New Plugin**.
2. Search for **Low Stock Alert for WooCommerce**.
3. Click **Install Now**, then **Activate**.

= Set up in three steps =

1. Open **Low Stock Alert** in the admin menu.
2. Under **Notifications**, choose who should receive alerts.
3. Under **Alert Rules**, set your threshold and channels.

WooCommerce must be installed and active. See the [quick start guide](https://lowstock.vercel.app/documentation/quick-start/?utm_source=wordpress.org&utm_medium=readme&utm_campaign=plugin-page&utm_content=quick-start) for more.

== Frequently Asked Questions ==

= How do I get a low stock alert in WooCommerce? =

Install and activate the plugin, choose your recipients under **Notifications**, and set a threshold in your alert rule. Alerts start with the next stock change.

= Does it replace the WooCommerce low stock email? =

It runs beside it. You can keep WooCommerce's own emails, or switch them off under **WooCommerce → Settings → Products → Inventory**.

= Can I set a different threshold for each product? =

Yes. When WooCommerce's **Low stock threshold** field is filled in on a product or variation, the plugin uses it. Otherwise it uses the threshold in your alert rule. Editing these in bulk from one screen is a Pro feature.

= Will it keep emailing me while a product stays low? =

No. An alert is sent when a product crosses into a low, out of stock or backorder state. A cooldown also holds back repeat alerts.

= Does it alert me when I import a CSV or edit stock by hand? =

Yes. It listens to WooCommerce's stock hooks, so manual edits, imports, POS syncs, API updates and orders are all covered.

= Does it work with variable products? =

Yes. Variations are watched one by one, and the alert names the variation.

= Are Slack and Discord alerts free? =

Yes. The Slack, Discord, Webhooks and Reports & Analytics add-ons are included. Switch them on under **Add-ons**.

= Who can open the plugin screens? =

Users with the `manage_woocommerce` capability, which means administrators and shop managers by default.

= Is my data deleted when I uninstall? =

No, not by default. Your rules, settings and logs stay unless you switch on data removal in the plugin settings.

= How long are notification records kept? =

30 days by default. Older records are removed once a day.

= Do I need the free plugin if I buy Pro? =

Yes. Pro runs on top of this plugin, and both need WooCommerce.

== External Services ==

The add-ons below send data to outside services only when you switch them on.

= Slack =

Only if you switch on the Slack add-on and enter a webhook URL. Each alert sends the product name, SKU, stock, threshold and rule name to your Slack webhook.

[Terms of Service](https://slack.com/terms-of-service) · [Privacy Policy](https://slack.com/trust/privacy/privacy-policy)

= Discord =

Only if you switch on the Discord add-on and enter a webhook URL. Each alert sends the product name, SKU, stock, threshold and rule name to your Discord webhook.

[Terms of Service](https://discord.com/terms) · [Privacy Policy](https://discord.com/privacy)

= Your own webhook =

Only if you switch on the Webhooks add-on. Alert and product details, your site URL and an edit link are sent to the address you enter. That service's own terms and privacy policy apply.

== Screenshots ==

1. WooCommerce low stock dashboard with low stock and out of stock counts, alert trend and stock status chart
2. Low stock alert rules for WooCommerce, ordered by priority with an on and off switch (more than one rule is Pro)
3. WooCommerce stock alert rule editor with product scope and low stock threshold conditions
4. WooCommerce stock notification log showing which low stock alerts were sent or failed (Pro)
5. WooCommerce inventory screen to set a low stock threshold for each product (Pro)
6. WooCommerce low stock alert settings to stop duplicate emails, set a cooldown and get back in stock alerts
7. Add-ons for Slack, Discord, Webhooks and Reports, switched on with one click

== Changelog ==

= 3.1.0 =

* New: Redesigned dashboard with stock cards, alert trend, stock status chart, needs attention list and inventory table
* New: Redesigned Add-ons screen with plan and status filters
* New: Redesigned Pro pricing screen that marks every feature Free or Pro
* New: Get Pro link in the admin menu
* Improve: Documentation and support links open the plugin website
* Improve: More strings can be translated, including chart dates

= 3.0.0 =

* New: Alert rules with AND / OR conditions, delivery channels and a cooldown
* New: Instant, daily and weekly delivery
* New: Dashboard with a 7, 30 and 90 day alert chart
* New: Add-ons screen with free Slack, Discord, Webhooks and Reports & Analytics
* New: Light and dark admin themes
* New: Optional opt-in and Pro checkout through Freemius
* New: Optional data removal on uninstall
* New: (Pro) Unlimited rules, tag and variation scopes, and recipients per rule
* New: (Pro) Products screen for bulk thresholds
* New: (Pro) Notification logs with filters, retry and CSV export
* New: (Pro) Twilio SMS and Custom Webhook Events
* Improve: Shop managers can now open the plugin screens (`manage_woocommerce`)
* Improve: Rebuilt code base with new hooks for developers
* Fix: Uninstall now removes the database table when data removal is switched on

= 2.0.0 =

* New: Per-product threshold support through WooCommerce's own field
* New: Branded WooCommerce email and multiple recipients
* New: Out of stock and backorder alerts
* New: HPOS compatibility
* Improve: Alerts now fire on any stock change, not only on orders
* Fix: A product that stays low no longer sends repeated emails

= 1.0.0 =

* New: Initial release

== Upgrade Notice ==

= 3.1.0 =
Redesigned dashboard, Add-ons and pricing screens.

= 3.0.0 =
Major update. Your threshold and recipients carry over as a "Global fallback" rule. New dashboard, alert rules and free Slack, Discord and webhook alerts.

== Developers ==

Extend the plugin with hooks such as `lsaw_should_send_alert`, `lsaw_stock_threshold`, `lsaw_alert_recipients`, `lsaw_register_channels` and `lsaw_register_addons`. See [hooks and filters](https://lowstock.vercel.app/documentation/hooks-and-filters/?utm_source=wordpress.org&utm_medium=readme&utm_campaign=plugin-page&utm_content=hooks-and-filters).
