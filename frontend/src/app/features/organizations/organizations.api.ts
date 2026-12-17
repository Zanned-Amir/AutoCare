import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API_URL, Page } from '@core/api/api';
import { StoredFile } from '@shared/types/stored-file';
import { AddMemberValue, OrganizationFormValue } from './organizations.schema';
import {
  BookingScheduleValue,
  AcceptedInvitation,
  Invitation,
  InvitationPreview,
  Member,
  MemberRoleKey,
  MemberStatus,
  MyOrganization,
  Organization,
  OrganizationSearchFilters,
  OrganizationStatus,
  UserMembership,
} from './organizations.types';

/** Empty optional text fields are sent as null so the backend stores NULL, not ''. */
function toBody(value: OrganizationFormValue) {
  const blankToNull = (text: string) => (text.trim() ? text.trim() : null);
  return {
    ...value,
    description: blankToNull(value.description),
    address: blankToNull(value.address),
    serviceZone: blankToNull(value.serviceZone),
  };
}

function toFormData(file: File): FormData {
  const body = new FormData();
  body.append('file', file);
  return body;
}

@Injectable({ providedIn: 'root' })
export class OrganizationsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_URL}/organizations`;

  /** Files through the member's workspace, or through /admin for staff (any organization). */
  private filesUrl(organizationId: string, admin: boolean): string {
    return admin
      ? `${API_URL}/admin/organizations/${organizationId}`
      : `${this.baseUrl}/${organizationId}`;
  }

  getLogo(organizationId: string, admin = false): Promise<StoredFile | null> {
    return firstValueFrom(
      this.http.get<StoredFile | null>(`${this.filesUrl(organizationId, admin)}/logo`),
    );
  }

  uploadLogo(organizationId: string, file: File, admin = false): Promise<StoredFile> {
    return firstValueFrom(
      this.http.put<StoredFile>(`${this.filesUrl(organizationId, admin)}/logo`, toFormData(file)),
    );
  }

  deleteLogo(organizationId: string, admin = false): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.filesUrl(organizationId, admin)}/logo`));
  }

  listPhotos(organizationId: string, admin = false): Promise<StoredFile[]> {
    return firstValueFrom(
      this.http.get<StoredFile[]>(`${this.filesUrl(organizationId, admin)}/photos`),
    );
  }

  uploadPhoto(organizationId: string, file: File, admin = false): Promise<StoredFile> {
    return firstValueFrom(
      this.http.post<StoredFile>(
        `${this.filesUrl(organizationId, admin)}/photos`,
        toFormData(file),
      ),
    );
  }

  /** Every photo id in the new order; the first one is the cover. */
  reorderPhotos(organizationId: string, fileIds: string[], admin = false): Promise<StoredFile[]> {
    return firstValueFrom(
      this.http.put<StoredFile[]>(`${this.filesUrl(organizationId, admin)}/photos/order`, {
        fileIds,
      }),
    );
  }

  deletePhoto(organizationId: string, fileId: string, admin = false): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.filesUrl(organizationId, admin)}/photos/${fileId}`),
    );
  }

  listDocuments(organizationId: string, admin = false): Promise<StoredFile[]> {
    return firstValueFrom(
      this.http.get<StoredFile[]>(`${this.filesUrl(organizationId, admin)}/documents`),
    );
  }

  uploadDocument(organizationId: string, file: File, admin = false): Promise<StoredFile> {
    return firstValueFrom(
      this.http.post<StoredFile>(
        `${this.filesUrl(organizationId, admin)}/documents`,
        toFormData(file),
      ),
    );
  }

  deleteDocument(organizationId: string, fileId: string, admin = false): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.filesUrl(organizationId, admin)}/documents/${fileId}`),
    );
  }

  listDocumentsForReview(organizationId: string): Promise<StoredFile[]> {
    return firstValueFrom(
      this.http.get<StoredFile[]>(`${API_URL}/admin/organizations/${organizationId}/documents`),
    );
  }

  listMyOrganizations(): Promise<MyOrganization[]> {
    return firstValueFrom(this.http.get<MyOrganization[]>(`${this.baseUrl}/mine`));
  }

  listGovernorates(): Promise<string[]> {
    return firstValueFrom(this.http.get<string[]>(`${this.baseUrl}/governorates`));
  }

  createOrganization(value: OrganizationFormValue): Promise<MyOrganization> {
    return firstValueFrom(this.http.post<MyOrganization>(this.baseUrl, toBody(value)));
  }

  updateOrganization(id: string, value: OrganizationFormValue): Promise<Organization> {
    // The type is chosen at creation and cannot change; the backend ignores it on update.
    return firstValueFrom(this.http.put<Organization>(`${this.baseUrl}/${id}`, toBody(value)));
  }

  updateOrganizationSchedule(id: string, value: BookingScheduleValue): Promise<Organization> {
    return firstValueFrom(this.http.put<Organization>(`${this.baseUrl}/${id}/schedule`, value));
  }

  /** The team through /admin/organizations (any organization) or the member's own workspace. */
  private membersUrl(organizationId: string, admin: boolean): string {
    return admin
      ? `${API_URL}/admin/organizations/${organizationId}/members`
      : `${this.baseUrl}/${organizationId}/members`;
  }

  listUserMemberships(userId: string): Promise<UserMembership[]> {
    return firstValueFrom(
      this.http.get<UserMembership[]>(`${API_URL}/admin/users/${userId}/organizations`),
    );
  }

  listMembers(organizationId: string): Promise<Member[]> {
    return firstValueFrom(this.http.get<Member[]>(`${this.baseUrl}/${organizationId}/members`));
  }

  addMember(organizationId: string, value: AddMemberValue, admin = false): Promise<Member> {
    return firstValueFrom(this.http.post<Member>(this.membersUrl(organizationId, admin), value));
  }

  listInvitations(organizationId: string): Promise<Invitation[]> {
    return firstValueFrom(
      this.http.get<Invitation[]>(`${this.baseUrl}/${organizationId}/invitations`),
    );
  }

  inviteMember(organizationId: string, value: AddMemberValue): Promise<Invitation> {
    return firstValueFrom(
      this.http.post<Invitation>(`${this.baseUrl}/${organizationId}/invitations`, value),
    );
  }

  revokeInvitation(organizationId: string, invitationId: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.baseUrl}/${organizationId}/invitations/${invitationId}`),
    );
  }

  /** The token goes in the body so it stays out of URLs and server logs. */
  previewInvitation(token: string): Promise<InvitationPreview> {
    return firstValueFrom(
      this.http.post<InvitationPreview>(`${API_URL}/organization-invitations/preview`, { token }),
    );
  }

  acceptInvitation(token: string): Promise<AcceptedInvitation> {
    return firstValueFrom(
      this.http.post<AcceptedInvitation>(`${API_URL}/organization-invitations/accept`, { token }),
    );
  }

  changeMemberRole(
    organizationId: string,
    memberId: string,
    roleKey: MemberRoleKey,
    admin = false,
  ): Promise<Member> {
    return firstValueFrom(
      this.http.put<Member>(`${this.membersUrl(organizationId, admin)}/${memberId}/role`, {
        roleKey,
      }),
    );
  }

  changeMemberStatus(
    organizationId: string,
    memberId: string,
    status: MemberStatus,
    admin = false,
  ): Promise<Member> {
    return firstValueFrom(
      this.http.put<Member>(`${this.membersUrl(organizationId, admin)}/${memberId}/status`, {
        status,
      }),
    );
  }

  removeMember(organizationId: string, memberId: string, admin = false): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.membersUrl(organizationId, admin)}/${memberId}`),
    );
  }

  searchOrganizations(
    status: OrganizationStatus | null,
    page: number,
    filters?: OrganizationSearchFilters,
    size = 20,
  ): Promise<Page<Organization>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (status) {
      params = params.set('status', status);
    }
    if (filters?.q.trim()) params = params.set('q', filters.q.trim());
    if (filters?.type) params = params.set('type', filters.type);
    if (filters?.governorate) params = params.set('governorate', filters.governorate);
    if (filters?.sort) params = params.set('sort', filters.sort);
    return firstValueFrom(
      this.http.get<Page<Organization>>(`${API_URL}/admin/organizations`, { params }),
    );
  }

  approveOrganization(id: string): Promise<Organization> {
    return firstValueFrom(
      this.http.post<Organization>(`${API_URL}/admin/organizations/${id}/approve`, null),
    );
  }

  /** Admin: opens an organization for an existing account, approved at once when asked. */
  adminCreateOrganization(
    ownerEmail: string,
    approve: boolean,
    value: OrganizationFormValue,
  ): Promise<Organization> {
    return firstValueFrom(
      this.http.post<Organization>(`${API_URL}/admin/organizations`, {
        ownerEmail,
        approve,
        organization: value,
      }),
    );
  }

  adminUpdateOrganization(id: string, value: OrganizationFormValue): Promise<Organization> {
    return firstValueFrom(
      this.http.put<Organization>(`${API_URL}/admin/organizations/${id}`, value),
    );
  }

  adminGetOrganization(id: string): Promise<Organization> {
    return firstValueFrom(this.http.get<Organization>(`${API_URL}/admin/organizations/${id}`));
  }

  adminListMembers(id: string): Promise<Member[]> {
    return firstValueFrom(this.http.get<Member[]>(`${API_URL}/admin/organizations/${id}/members`));
  }

  suspendOrganization(id: string): Promise<Organization> {
    return firstValueFrom(
      this.http.post<Organization>(`${API_URL}/admin/organizations/${id}/suspend`, null),
    );
  }
}
