/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ProjectDocument } from '../types/projectDocument';
import {
  deleteProjectDocument,
  getProjectDocument,
  listProjectDocuments,
  saveProjectDocument,
} from './projectDocumentStorage';

export interface IProjectRepository {
  list(): Promise<ProjectDocument[]>;
  get(id: string): Promise<ProjectDocument | null>;
  save(doc: ProjectDocument): Promise<ProjectDocument>;
  delete(id: string): Promise<void>;
}

export const projectRepository: IProjectRepository = {
  list: listProjectDocuments,
  get: getProjectDocument,
  save: saveProjectDocument,
  delete: deleteProjectDocument,
};
