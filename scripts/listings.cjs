// Listing-only entries are metadata. They never enter the hosted CSS catalogue.
function validListing(item) {
  const keys=['id','name','creator','github','appearance','description','source','submission','after'];
  return item && Object.keys(item).every(k=>keys.includes(k)) &&
    typeof item.id==='string' && /^[a-z0-9][a-z0-9-]*$/.test(item.id) &&
    ['light','dark'].includes(item.appearance) &&
    [item.name,item.creator,item.description].every(s=>typeof s==='string' && s.trim() &&
      !/[<>\p{Cc}\p{Cf}]/u.test(s)) &&
    !/(?:https?:|www\.|!\[|\]\()/i.test(item.description) &&
    item.name.length<=64 && item.creator.length<=80 && item.description.length<=500 &&
    typeof item.github==='string' && /^[a-z0-9-]{1,39}$/i.test(item.github) &&
    typeof item.source==='string' && /^https:\/\/github\.com\/[\w-]+\/[\w-][\w.-]*$/.test(item.source) &&
    (item.submission===undefined || (Number.isSafeInteger(item.submission) && item.submission>0)) &&
    (item.after===undefined || (Number.isSafeInteger(item.after) && item.after>=0));
}

function gallery(themes,listings) {
  const items=[...themes];
  for (const [index,item] of listings.entries()) {
    if (!validListing(item) || items.some(t=>t.id===item.id || t.name.toLowerCase()===item.name.toLowerCase()))
      throw Error('Invalid or duplicate listing-only entry');
    // Preserve the order of submissions without adding timestamps to old themes.
    items.splice((item.after ?? themes.length)+index,0,{...item,listingOnly:true});
  }
  return items;
}
module.exports={validListing,gallery};
