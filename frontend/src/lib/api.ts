import axios, { AxiosInstance, InternalAxiosRequestConfig } from "axios";
import {
  Board,
  BoardItem,
  Cloth3DResponse,
  CoutureStylingFolio,
  ExportResponse,
  FeedbackResponse,
  GenerationLineageResponse,
  GenerationResponse,
  HealthStatus,
  LoginPayload,
  RemoteConnectResponse,
  SignupPayload,
  StylingFolioExportResponse,
  TokenResponse,
  TryOnResponse,
  SavedLookItem,
  SavedPromptChainItem,
  User,
} from "@/types";

let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export const setAccessToken = (token: string | null) => {
  inMemoryAccessToken = token;
};

export const getAccessToken = (): string | null => inMemoryAccessToken;

export const apiClient: AxiosInstance = axios.create({
  baseURL: "/api/v1",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 180000,
});

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (inMemoryAccessToken && config.headers) {
      config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
    }
    if (config.data instanceof FormData && config.headers) {
      delete config.headers["Content-Type"];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !String(originalRequest.url || "").includes("/auth/refresh") &&
      !String(originalRequest.url || "").includes("/auth/login") &&
      !String(originalRequest.url || "").includes("/auth/signup")
    ) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = apiClient
            .post<TokenResponse>("/auth/refresh")
            .then((res) => {
              setAccessToken(res.data.access_token);
              return res.data.access_token;
            })
            .catch((refreshErr: unknown) => {
              if (
                axios.isAxiosError(refreshErr) &&
                (refreshErr.response?.status === 401 ||
                  refreshErr.response?.status === 403)
              ) {
                setAccessToken(null);
              }
              return null;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const nextToken = await refreshPromise;
        if (nextToken && originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${nextToken}`;
          return apiClient(originalRequest);
        }
      } catch {
        setAccessToken(null);
      }
    }
    return Promise.reject(error);
  }
);

export const api = {
  // Engine Health (proxied via next.config.mjs /api/health -> /health)
  checkHealth: async (): Promise<HealthStatus> => {
    const res = await axios.get<HealthStatus>("/api/health", { timeout: 5000 });
    return res.data;
  },

  // Authentication
  login: async (payload: LoginPayload): Promise<TokenResponse> => {
    const res = await apiClient.post<TokenResponse>("/auth/login", payload);
    setAccessToken(res.data.access_token);
    return res.data;
  },

  signup: async (payload: SignupPayload): Promise<TokenResponse> => {
    const res = await apiClient.post<TokenResponse>("/auth/signup", payload);
    setAccessToken(res.data.access_token);
    return res.data;
  },

  refreshSession: async (): Promise<TokenResponse> => {
    const res = await apiClient.post<TokenResponse>("/auth/refresh");
    setAccessToken(res.data.access_token);
    return res.data;
  },

  getCurrentUser: async (): Promise<User> => {
    const res = await apiClient.get<User>("/auth/me");
    return res.data;
  },

  logout: async (): Promise<void> => {
    try {
      await apiClient.post("/auth/logout");
    } catch {
      // Ignore offline logout errors
    } finally {
      setAccessToken(null);
    }
  },

  // Generations & Iterative Refinement
  listGenerations: async (limit = 200): Promise<GenerationResponse[]> => {
    const res = await apiClient.get<GenerationResponse[]>(
      `/generations?limit=${limit}`
    );
    return res.data;
  },

  getGeneration: async (generationId: string): Promise<GenerationResponse> => {
    const res = await apiClient.get<GenerationResponse>(
      `/generations/${generationId}`
    );
    return res.data;
  },

  deleteGeneration: async (generationId: string): Promise<void> => {
    await apiClient.delete(`/generations/${generationId}`);
  },

  getGenerationLineage: async (
    generationId: string
  ): Promise<GenerationLineageResponse> => {
    const res = await apiClient.get<GenerationLineageResponse>(
      `/generations/${generationId}/lineage`
    );
    return res.data;
  },

  createGeneration: async (formData: FormData): Promise<GenerationResponse> => {
    const res = await apiClient.post<GenerationResponse>(
      "/generations",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return res.data;
  },

  clarifyGeneration: async (
    generationId: string,
    answerText: string,
    batchSize = 4
  ): Promise<GenerationResponse> => {
    const res = await apiClient.post<GenerationResponse>(
      `/generations/${generationId}/clarify`,
      { answer_text: answerText, batch_size: batchSize }
    );
    return res.data;
  },

  submitFeedback: async (
    generationId: string,
    feedbackText: string,
    conceptImageId?: string
  ): Promise<FeedbackResponse> => {
    const res = await apiClient.post<FeedbackResponse>(
      `/generations/${generationId}/feedback`,
      { feedback_text: feedbackText, concept_image_id: conceptImageId }
    );
    return res.data;
  },

  inpaintConcept: async (
    generationId: string,
    formData: FormData
  ): Promise<GenerationResponse> => {
    const res = await apiClient.post<GenerationResponse>(
      `/generations/${generationId}/inpaint`,
      formData
    );
    return res.data;
  },

  createVariations: async (
    generationId: string,
    formData: FormData
  ): Promise<GenerationResponse> => {
    const res = await apiClient.post<GenerationResponse>(
      `/generations/${generationId}/variations`,
      formData
    );
    return res.data;
  },

  // Moodboards
  listBoards: async (): Promise<Board[]> => {
    const res = await apiClient.get<Board[]>("/boards");
    return res.data;
  },

  createBoard: async (title: string): Promise<Board> => {
    const res = await apiClient.post<Board>("/boards", { title });
    return res.data;
  },

  getBoard: async (boardId: string): Promise<Board> => {
    const res = await apiClient.get<Board>(`/boards/${boardId}`);
    return res.data;
  },

  renameBoard: async (boardId: string, title: string): Promise<Board> => {
    const res = await apiClient.patch<Board>(`/boards/${boardId}`, { title });
    return res.data;
  },

  deleteBoard: async (boardId: string): Promise<void> => {
    await apiClient.delete(`/boards/${boardId}`);
  },

  pinConceptToBoard: async (
    boardId: string,
    payload: {
      concept_image_id: string;
      position_x?: number;
      position_y?: number;
      annotation?: string;
    }
  ): Promise<BoardItem> => {
    const res = await apiClient.post<BoardItem>(
      `/boards/${boardId}/items`,
      payload
    );
    return res.data;
  },

  updateBoardItem: async (
    boardId: string,
    itemId: string,
    payload: {
      position_x?: number;
      position_y?: number;
      annotation?: string;
    }
  ): Promise<BoardItem> => {
    const res = await apiClient.patch<BoardItem>(
      `/boards/${boardId}/items/${itemId}`,
      payload
    );
    return res.data;
  },

  deleteBoardItem: async (boardId: string, itemId: string): Promise<void> => {
    await apiClient.delete(`/boards/${boardId}/items/${itemId}`);
  },

  // PDF Design Brief Export
  exportConceptBrief: async (conceptId: string): Promise<ExportResponse> => {
    const res = await apiClient.post<ExportResponse>(
      `/concepts/${conceptId}/export`
    );
    return res.data;
  },

  // Haute Couture Styling Folio
  getConceptStylingFolio: async (conceptId: string): Promise<CoutureStylingFolio> => {
    const res = await apiClient.get<CoutureStylingFolio>(
      `/concepts/${conceptId}/styling-folio`
    );
    return res.data;
  },

  exportConceptStylingFolio: async (
    conceptId: string
  ): Promise<StylingFolioExportResponse> => {
    const res = await apiClient.post<StylingFolioExportResponse>(
      `/concepts/${conceptId}/styling-folio/export`
    );
    return res.data;
  },

  // Remote Colab GPU Worker Connection
  connectRemoteGpu: async (url: string): Promise<RemoteConnectResponse> => {
    const res = await apiClient.post<RemoteConnectResponse>(
      "/system/remote-inference",
      { url }
    );
    return res.data;
  },

  disconnectRemoteGpu: async (): Promise<void> => {
    await apiClient.delete("/system/remote-inference");
  },

  // 3D Cloth Enabler
  getConceptCloth3D: async (conceptId: string): Promise<Cloth3DResponse> => {
    const res = await apiClient.get<Cloth3DResponse>(
      `/generations/concepts/${conceptId}/3d`
    );
    return res.data;
  },

  // Personalized Virtual Try-On
  tryOnConcept: async (
    conceptId: string,
    payload: { file?: File; mannequin_preset?: string }
  ): Promise<TryOnResponse> => {
    const formData = new FormData();
    if (payload.file) {
      formData.append("person_image", payload.file);
    }
    if (payload.mannequin_preset) {
      formData.append("mannequin_preset", payload.mannequin_preset);
    }
    const res = await apiClient.post<TryOnResponse>(
      `/generations/concepts/${conceptId}/try-on`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );
    return res.data;
  },

  // Saved Best Test Results
  listSavedLooks: async (): Promise<SavedLookItem[]> => {
    const res = await apiClient.get<SavedLookItem[]>("/saved-looks");
    return res.data;
  },

  saveBestLook: async (
    concept_image_id: string,
    notes?: string
  ): Promise<SavedLookItem> => {
    const res = await apiClient.post<SavedLookItem>("/saved-looks", {
      concept_image_id,
      notes,
    });
    return res.data;
  },

  unsaveBestLook: async (concept_image_id: string): Promise<void> => {
    await apiClient.delete(`/saved-looks/${concept_image_id}`);
  },

  // Saved Prompt Chains
  listSavedPromptChains: async (): Promise<SavedPromptChainItem[]> => {
    const res = await apiClient.get<SavedPromptChainItem[]>("/saved-prompt-chains");
    return res.data;
  },

  savePromptChain: async (
    generation_id: string,
    concept_image_id?: string,
    notes?: string
  ): Promise<SavedPromptChainItem> => {
    const res = await apiClient.post<SavedPromptChainItem>("/saved-prompt-chains", {
      generation_id,
      concept_image_id,
      notes,
    });
    return res.data;
  },

  unsavePromptChain: async (root_or_chain_id: string): Promise<void> => {
    await apiClient.delete(`/saved-prompt-chains/${root_or_chain_id}`);
  },
};
