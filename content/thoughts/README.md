# thoughts

every `.md` file in this folder is one article on the site. to add one:

1. make `my-title.md` here. the file name is the url: `/thoughts/my-title`.
2. start it with this block, then write markdown under it:

   ```
   ---
   title: my title
   date: 2026-12-20
   summary: one line shown under the title in the list.
   ---
   ```

3. pictures go in `public/thoughts/my-title/`. use them by file name: `![what it shows](photo.jpg)`.

that is all. the list at `/thoughts`, the article page and the sitemap pick it up on their own, newest first.

- `==words==` are highlighted.
- add `draft: true` to the block to keep an article off the site.
- this file is not an article: files named README are skipped.
