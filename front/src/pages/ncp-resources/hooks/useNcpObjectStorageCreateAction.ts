type Params = {
  handleCreateObjectStorageSubmit: (bucketName: string) => Promise<boolean>;
  closeCreateObjectStorageModal: () => void;
};

export default function useNcpObjectStorageCreateAction({
  handleCreateObjectStorageSubmit,
  closeCreateObjectStorageModal,
}: Params) {
  async function submitObjectStorageCreate(bucketName: string): Promise<void> {
    const success = await handleCreateObjectStorageSubmit(bucketName);
    if (success) {
      closeCreateObjectStorageModal();
    }
  }

  return {
    submitObjectStorageCreate,
  };
}
