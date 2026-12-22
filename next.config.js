/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    missingSuspenseWithCSRBailout: false,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'carvior-bucket.s3.ap-northeast-2.amazonaws.com',
      },
    ],

    /*
      줄인 사진을 한 달 동안 들고 있는다.

      ⚠ 기본값은 **60초**다. S3 가 Cache-Control 을 안 주기 때문에(ETag 만 준다)
        Next 는 이 값을 쓰는데, 60초가 지나면 같은 사진을 처음부터 다시 줄인다.
        리포트 한 장에 사진이 100장 넘게 붙는 일이 흔해서(45너7508 은 116장),
        그대로 두면 누가 1분 뒤에 같은 리포트를 열 때마다 116장을 다시 줄인다.

      사진 주소에는 올린 시각이 박혀 있어(…/1796121135444_photo_….jpg) 같은 주소가
      다른 사진을 가리키는 일이 없다. 그래서 오래 들고 있어도 틀린 그림이 나올 수 없다.
    */
    minimumCacheTTL: 2678400, // 31일
  },
};

module.exports = nextConfig;
