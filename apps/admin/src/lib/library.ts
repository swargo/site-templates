'use server';

import { listLibraryImages } from './media';
import { requireUser } from './session';

/** The media library, for the photo pickers (loaded when a picker opens). */
export async function listLibraryAction() {
  await requireUser();
  return listLibraryImages();
}
