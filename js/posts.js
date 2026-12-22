// Builds the blog index from the posts, so a new post only has to be written once.
(() => {
  const list = document.querySelector(".blog .index ol");
  document.querySelectorAll(".post").forEach((post, i) => {
    const time = post.querySelector("time");
    const text = (post.querySelector("h2") || post.querySelector(".post-body p")).textContent.trim();
    post.id = `post-${time.dateTime}`;
    if (document.getElementById(post.id) !== post) post.id += `-${i}`;
    const item = document.createElement("li");
    const link = document.createElement("a");
    const when = document.createElement("span");
    const name = document.createElement("span");
    link.href = `#${post.id}`;
    link.title = text;
    when.className = "index-year";
    when.textContent = time.textContent.replace(/ 20(\d\d)$/, " ’$1");
    name.className = "index-name";
    name.textContent = text;
    link.append(when, name);
    item.append(link);
    list.append(item);
  });
  // Links to a post only work once it has its id.
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
})();
